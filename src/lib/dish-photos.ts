import "server-only";

import { prisma } from "@/lib/db";
import { isDishQueryAiConfigured, suggestDishQueries } from "@/lib/dish-query-ai";

export const DISH_PHOTO_PREFIX = "/dish-photo/";
export const DISH_PHOTO_BATCH_LIMIT = 24;
export const DISH_PHOTO_KEY_RE = /^[a-z0-9-]{2,80}$/;

const NEGATIVE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_IMAGE_BYTES = 2_500_000;

const USER_AGENT =
  "TapLink/1.0 (dish photo lookup; https://taplink-live.netlify.app)";

function debug(...args: unknown[]) {
  if (process.env.DISH_PHOTO_DEBUG === "1") console.info("[dish-photo]", ...args);
}

/**
 * Wikimedia serves resized thumbs from thumb.wikimedia.org (about 500px wide
 * keeps files small and quick to download). Unscaled originals are rewritten
 * to that host too, and tiny originals are skipped. Returns null to skip.
 */
function preferWikimediaThumb(url: string, width?: number): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "upload.wikimedia.org" && parsed.hostname !== "thumb.wikimedia.org") {
      return url;
    }
    if (!parsed.pathname.startsWith("/wikipedia/")) return url;
    parsed.search = "";

    if (parsed.pathname.includes("/thumb/")) {
      parsed.pathname = parsed.pathname.replace(
        /\/(\d+)px-([^/]+)$/,
        (match, px: string, name: string) =>
          Number(px) > 500 ? `/500px-${name}` : match,
      );
      return parsed.toString();
    }

    if (!width || width < 320) return null;
    const parts = parsed.pathname.split("/").filter(Boolean);
    const filename = parts[parts.length - 1];
    const dir = parts.slice(0, -1);
    const target = Math.max(
      320,
      Math.min(500, Math.floor((width - 1) / 10) * 10),
    );
    // /wikipedia/commons/8/89/File.jpg -> /wikipedia/commons/thumb/8/89/File.jpg/500px-File.jpg
    const thumbPath = `/${dir.slice(0, 2).join("/")}/thumb/${dir
      .slice(2)
      .join("/")}/${filename}/${target}px-${filename}`;
    parsed.hostname = "thumb.wikimedia.org";
    parsed.pathname = thumbPath;
    return parsed.toString();
  } catch {
    return null;
  }
}

const FILLER_WORDS = new Set([
  "with",
  "and",
  "the",
  "a",
  "an",
  "of",
  "in",
  "on",
  "for",
  "to",
  "fresh",
  "special",
  "chef",
  "chefs",
  "chef's",
  "signature",
  "homemade",
  "home",
  "made",
  "style",
  "plain",
  "simple",
  "hot",
  "new",
  "our",
  "best",
  "tasty",
  "delicious",
  "plate",
  "bowl",
  "cup",
  "glass",
  "pcs",
  "pc",
  "piece",
  "pieces",
  "half",
  "full",
  "small",
  "medium",
  "large",
  "regular",
  "jumbo",
  "single",
  "double",
]);

/**
 * Meat / egg words grouped so regional names resolve to the same family
 * (murgh and chicken both mean chicken, gosht and mutton both mean mutton).
 */
const MEAT_GROUPS: Record<string, string> = {
  chicken: "chicken",
  murgh: "chicken",
  murg: "chicken",
  kukda: "chicken",
  kukkad: "chicken",
  mutton: "mutton",
  lamb: "mutton",
  goat: "mutton",
  gosht: "mutton",
  maans: "mutton",
  mans: "mutton",
  beef: "beef",
  pork: "pork",
  fish: "fish",
  machli: "fish",
  machhli: "fish",
  prawn: "seafood",
  prawns: "seafood",
  shrimp: "seafood",
  crab: "seafood",
  lobster: "seafood",
  squid: "seafood",
  jhinga: "seafood",
  egg: "egg",
  eggs: "egg",
  anda: "egg",
};

function meatGroups(value: string): string[] {
  return tokens(value)
    .map((token) => MEAT_GROUPS[token])
    .filter((group): group is string => Boolean(group));
}

type Candidate = {
  title: string;
  imageUrl: string;
  source: "themealdb" | "wikipedia" | "openverse";
  sourceUrl?: string;
  attribution?: string;
  width?: number;
  height?: number;
};

type FoundPhoto = Candidate & {
  data: Buffer;
  mimeType: string;
};

function searchTimeoutMs() {
  const raw = Number(process.env.DISH_PHOTO_TIMEOUT_MS ?? "");
  if (Number.isFinite(raw) && raw >= 500) return Math.min(raw, 15000);
  return 2200;
}

function downloadTimeoutMs() {
  return Math.max(searchTimeoutMs(), 3000);
}

/** Trim prices, portion sizes and bracket notes from a dish name. */
export function cleanDishName(raw: string): string {
  const cleaned = raw
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/[â‚¹$â‚¬Â£]\s*\d+(?:[.,]\d+)?/g, " ")
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:rs|inr|pcs|pc|pieces?|nos|gm|g|kg|ml|ltr|litre|liters?)\b/gi, " ")
    .replace(/\b(?:half|full|small|medium|large|regular|jumbo|single|double)\b/gi, " ")
    .replace(/[â€¢Â·|,;]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || raw.replace(/\s+/g, " ").trim();
}

/** Stable cache key for a dish name (shared across restaurants). */
export function dishPhotoKey(name: string): string {
  const slug = cleanDishName(name)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
  return slug || "dish";
}

export function dishPhotoUrl(key: string) {
  return `${DISH_PHOTO_PREFIX}${key}`;
}

function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .map((word) => word.trim())
    .filter((word) => word.length >= 2 && !FILLER_WORDS.has(word));
}

/**
 * Scores a photo candidate against a dish. `searchName` is what the search
 * actually looked for (the dish name normally, or a GLM-suggested phrase on
 * the fallback pass). Meat conflicts are always checked against the original
 * dish so a paneer or veg dish never gets a chicken photo.
 */
function scoreCandidate(
  candidate: Candidate,
  originalName: string,
  searchName = originalName,
): number {
  const query = cleanDishName(searchName).toLowerCase();
  const searchTokens = tokens(query);
  const originalTokens = tokens(cleanDishName(originalName));
  const titleTokens = new Set(tokens(candidate.title));
  if (searchTokens.length === 0 || titleTokens.size === 0) return -1;

  const originalMeats = meatGroups(originalTokens.join(" "));
  const searchMeats = meatGroups(searchTokens.join(" "));
  const allowedMeats = new Set([...originalMeats, ...searchMeats]);
  const titleMeats = meatGroups(candidate.title);
  if (titleMeats.some((meat) => !allowedMeats.has(meat))) return -1;
  // A meat dish (chicken biryani, murgh makhani) must match a meat photo,
  // never a paneer or vegetable dish that happens to share a word.
  if (originalMeats.length > 0 && titleMeats.length === 0) return -1;

  const overlap = searchTokens.filter((token) => titleTokens.has(token));
  if (overlap.length === 0) return -1;

  let score = (overlap.length / Math.min(searchTokens.length, 4)) * 4;
  if (candidate.source === "themealdb") score += 2.5;
  else if (candidate.source === "wikipedia") score += 2;
  else score += 1.2;

  const title = candidate.title.toLowerCase();
  if (title === query || title.includes(query) || query.includes(title)) score += 2;
  if (candidate.width && candidate.width < 300) score -= 1;
  if (candidate.height && candidate.height < 200) score -= 1;
  return score;
}

async function searchWikipedia(
  query: string,
  timeout: number,
): Promise<{ candidates: Candidate[]; ok: boolean }> {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    origin: "*",
    generator: "search",
    gsrsearch: query,
    gsrnamespace: "0",
    gsrlimit: "4",
    prop: "pageimages",
    piprop: "thumbnail",
    pithumbsize: "640",
  });
  try {
    const response = await fetch(
      `https://en.wikipedia.org/w/api.php?${params.toString()}`,
      {
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
        signal: AbortSignal.timeout(timeout),
        cache: "no-store",
      },
    );
    if (!response.ok) return { candidates: [], ok: false };
    const data = (await response.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            index?: number;
            thumbnail?: { source?: string; width?: number; height?: number };
          }
        >;
      };
    };
    const pages = Object.values(data.query?.pages ?? {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99),
    );
    const candidates: Candidate[] = [];
    for (const page of pages) {
      if (!page.title || !page.thumbnail?.source) continue;
      if (!page.thumbnail.source.startsWith("https://")) continue;
      const imageUrl = preferWikimediaThumb(
        page.thumbnail.source,
        page.thumbnail.width,
      );
      if (!imageUrl) continue;
      candidates.push({
        title: page.title,
        imageUrl,
        source: "wikipedia",
        sourceUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(
          page.title.replace(/ /g, "_"),
        )}`,
        width: page.thumbnail.width,
        height: page.thumbnail.height,
      });
    }
    return { candidates, ok: true };
  } catch {
    return { candidates: [], ok: false };
  }
}

async function searchMealDb(
  query: string,
  timeout: number,
): Promise<{ candidates: Candidate[]; ok: boolean }> {
  try {
    const response = await fetch(
      `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(query)}`,
      {
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
        signal: AbortSignal.timeout(timeout),
        cache: "no-store",
      },
    );
    if (!response.ok) return { candidates: [], ok: false };
    const data = (await response.json()) as {
      meals?: Array<{
        idMeal?: string;
        strMeal?: string;
        strMealThumb?: string;
        strSource?: string | null;
      }> | null;
    };
    const candidates: Candidate[] = [];
    for (const meal of (data.meals ?? []).slice(0, 4)) {
      if (!meal.strMeal || !meal.strMealThumb) continue;
      if (!meal.strMealThumb.startsWith("https://")) continue;
      candidates.push({
        title: meal.strMeal,
        imageUrl: `${meal.strMealThumb}/preview`,
        source: "themealdb",
        sourceUrl:
          meal.strSource ||
          (meal.idMeal
            ? `https://www.themealdb.com/meal/${meal.idMeal}`
            : undefined),
        attribution: "TheMealDB",
      });
    }
    return { candidates, ok: true };
  } catch {
    return { candidates: [], ok: false };
  }
}

async function searchOpenverse(
  query: string,
  timeout: number,
): Promise<{ candidates: Candidate[]; ok: boolean }> {
  const params = new URLSearchParams({
    q: query,
    page_size: "5",
    license_type: "commercial",
    mature: "false",
  });
  try {
    const response = await fetch(
      `https://api.openverse.org/v1/images/?${params.toString()}`,
      {
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
        signal: AbortSignal.timeout(timeout),
        cache: "no-store",
      },
    );
    if (!response.ok) return { candidates: [], ok: false };
    const data = (await response.json()) as {
      results?: Array<{
        title?: string;
        url?: string;
        thumbnail?: string;
        creator?: string;
        license?: string;
        license_version?: string;
        foreign_landing_url?: string;
        width?: number;
        height?: number;
      }>;
    };
    const candidates: Candidate[] = [];
    for (const item of (data.results ?? []).slice(0, 5)) {
      const imageUrl = item.thumbnail || item.url;
      if (!item.title || !imageUrl || !imageUrl.startsWith("https://")) continue;
      if (item.width && item.width < 320) continue;
      candidates.push({
        title: item.title,
        imageUrl,
        source: "openverse",
        sourceUrl: item.foreign_landing_url,
        attribution: [item.creator, item.license, item.license_version]
          .filter(Boolean)
          .join(" / "),
        width: item.width,
        height: item.height,
      });
    }
    return { candidates, ok: true };
  } catch {
    return { candidates: [], ok: false };
  }
}

async function downloadImage(
  url: string,
  timeout: number,
): Promise<{ data: Buffer; mimeType: string } | null> {
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "image/*" },
      signal: AbortSignal.timeout(timeout),
      redirect: "follow",
      cache: "no-store",
    });
    if (!response.ok) return null;
    const mimeType = (response.headers.get("content-type") ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (!mimeType.startsWith("image/") || mimeType === "image/svg+xml") {
      return null;
    }
    const declared = Number(response.headers.get("content-length") ?? "");
    if (Number.isFinite(declared) && declared > MAX_IMAGE_BYTES) return null;
    const data = Buffer.from(await response.arrayBuffer());
    if (data.length < 800 || data.length > MAX_IMAGE_BYTES) return null;
    return { data, mimeType: mimeType === "image/jpg" ? "image/jpeg" : mimeType };
  } catch {
    return null;
  }
}

type FindOutcome = {
  photo: FoundPhoto | null;
  hadResponse: boolean;
};

async function findBestPhoto(
  dishName: string,
  query: string,
  timeout: number,
  matchQueryName = false,
): Promise<FindOutcome> {
  const [wiki, meal] = await Promise.all([
    searchWikipedia(query, timeout),
    searchMealDb(query, timeout),
  ]);
  let hadResponse = wiki.ok || meal.ok;
  const searchName = matchQueryName ? query : dishName;

  const rank = (candidates: Candidate[]) =>
    candidates
      .map((candidate) => ({
        candidate,
        score: scoreCandidate(candidate, dishName, searchName),
      }))
      .filter((entry) => entry.score >= 3)
      .sort((a, b) => b.score - a.score);

  let ranked = rank([...wiki.candidates, ...meal.candidates]);

  if (ranked.length === 0) {
    const openverse = await searchOpenverse(query, timeout);
    if (openverse.ok) hadResponse = true;
    ranked = rank(openverse.candidates);
  }

  debug(
    "search",
    dishName,
    "q=",
    query,
    { wiki: wiki.ok, meal: meal.ok },
    ranked.map((entry) => `${entry.candidate.source}:${entry.candidate.title}:${entry.score.toFixed(1)}`),
  );

  // Only try candidates close to the best match; a failed download of the
  // exact dish should not fall back to a loosely related one.
  const topScore = ranked[0]?.score ?? 0;
  const shortlist = ranked
    .filter((entry) => entry.score >= topScore - 2)
    .slice(0, 3);

  for (const { candidate } of shortlist) {
    const image = await downloadImage(candidate.imageUrl, downloadTimeoutMs());
    if (image) {
      return { photo: { ...candidate, ...image }, hadResponse };
    }
    debug("download failed", candidate.imageUrl);
  }
  return { photo: null, hadResponse };
}

async function saveFoundPhoto(
  key: string,
  query: string,
  photo: FoundPhoto,
): Promise<void> {
  const fields = {
    query,
    status: "found",
    title: photo.title.slice(0, 200),
    mimeType: photo.mimeType,
    data: new Uint8Array(photo.data),
    source: photo.source,
    sourceUrl: photo.sourceUrl?.slice(0, 500) ?? null,
    attribution: photo.attribution?.slice(0, 300) ?? null,
  };
  await prisma.dishPhoto
    .upsert({
      where: { key },
      create: { key, ...fields },
      update: fields,
    })
    .catch((error) => {
      console.error("Dish photo cache write failed", error);
    });
}

async function saveMissingPhoto(key: string, query: string): Promise<void> {
  await prisma.dishPhoto
    .upsert({
      where: { key },
      create: { key, query, status: "missing" },
      update: {
        query,
        status: "missing",
        title: null,
        mimeType: null,
        data: null,
        source: null,
        sourceUrl: null,
        attribution: null,
      },
    })
    .catch((error) => {
      console.error("Dish photo cache write failed", error);
    });
}

function deepAiTimeoutMs() {
  const raw = Number(process.env.DISH_PHOTO_AI_TIMEOUT_MS ?? "");
  if (Number.isFinite(raw) && raw >= 1000) return Math.min(raw, 30000);
  // Background pass only: leaves room for the free GLM model's reasoning
  // before falling back to other providers.
  return 25000;
}

/** Fast pass: search using the dish name as typed. Never waits on an LLM. */
async function resolveDirectDishPhoto(
  name: string,
  key: string,
): Promise<string | null> {
  const timeout = searchTimeoutMs();
  const cleaned = cleanDishName(name) || name.trim();
  const outcome = await findBestPhoto(name, cleaned, timeout);

  if (outcome.photo) {
    debug("found (direct)", name, outcome.photo.source, outcome.photo.title, outcome.photo.data.length);
    await saveFoundPhoto(key, cleaned, outcome.photo);
    return dishPhotoUrl(key);
  }

  // Only remember a miss when at least one source answered. If everything
  // timed out or was unreachable, the next request can try again.
  debug("miss (direct)", name, { hadResponse: outcome.hadResponse });
  if (outcome.hadResponse) {
    await saveMissingPhoto(key, cleaned);
  }
  return null;
}

/**
 * Deep pass: asks the free LLM chain (OpenRouter GLM first) for a cleaner
 * search phrase, then searches with that phrase. Runs in the background after
 * the fast pass so the menu never waits for it.
 */
async function resolveDeepDishPhoto(
  name: string,
  key: string,
  aiPromise: Promise<Map<string, string>>,
): Promise<string | null> {
  const timeout = searchTimeoutMs();
  const cleaned = cleanDishName(name) || name.trim();
  const suggestions = await aiPromise;
  const suggestion = suggestions.get(name);
  if (!suggestion) return null;

  debug("deep query", name, "->", suggestion);
  const outcome = await findBestPhoto(name, suggestion, timeout, true);

  if (outcome.photo) {
    debug("found (deep)", name, outcome.photo.source, outcome.photo.title, outcome.photo.data.length);
    await saveFoundPhoto(key, cleaned, outcome.photo);
    return dishPhotoUrl(key);
  }
  debug("miss (deep)", name, { hadResponse: outcome.hadResponse });
  if (outcome.hadResponse) {
    await saveMissingPhoto(key, cleaned);
  }
  return null;
}

async function mapWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      await worker(items[index]);
    }
  });
  await Promise.all(runners);
}

/**
 * Find (or reuse cached) dish photos for a batch of dish names. Returns a
 * map keyed by the exact input name to a local image URL or null.
 *
 * - default (fast): searches using the typed dish name; cached misses are
 *   reused for a week.
 * - deep: ignores cached misses, asks the free LLM chain for a cleaner search
 *   phrase and searches again. Called in the background for dishes the fast
 *   pass could not find.
 */
export async function lookupDishPhotos(
  names: string[],
  options: { deep?: boolean } = {},
): Promise<Record<string, string | null>> {
  const deep = options.deep === true;
  const unique = [...new Set(names.map((name) => name.trim()).filter(Boolean))].slice(
    0,
    DISH_PHOTO_BATCH_LIMIT,
  );
  const results: Record<string, string | null> = {};
  if (unique.length === 0) return results;

  const entries = unique.map((name) => ({ name, key: dishPhotoKey(name) }));
  const existing = await prisma.dishPhoto.findMany({
    where: { key: { in: [...new Set(entries.map((entry) => entry.key))] } },
    select: { key: true, status: true, updatedAt: true },
  });
  const byKey = new Map(existing.map((row) => [row.key, row]));
  const now = Date.now();
  const pending: Array<{ name: string; key: string }> = [];

  for (const entry of entries) {
    const row = byKey.get(entry.key);
    if (row?.status === "found") {
      results[entry.name] = dishPhotoUrl(entry.key);
      continue;
    }
    if (!deep && row && now - row.updatedAt.getTime() < NEGATIVE_TTL_MS) {
      results[entry.name] = null;
      continue;
    }
    pending.push(entry);
  }
  debug("lookup", { deep, requested: unique.length, pending: pending.length });
  if (pending.length === 0) return results;

  if (deep) {
    if (!isDishQueryAiConfigured()) {
      for (const entry of pending) results[entry.name] = null;
      return results;
    }
    const aiPromise = suggestDishQueries(
      pending.map((entry) => entry.name),
      deepAiTimeoutMs(),
    ).catch(() => new Map());
    const resolved = new Map<string, string | null>();
    await mapWithConcurrency(pending, 4, async (entry) => {
      try {
        const url = await resolveDeepDishPhoto(entry.name, entry.key, aiPromise);
        resolved.set(entry.name, url);
      } catch (error) {
        console.error("Deep dish photo lookup failed", entry.name, error);
        resolved.set(entry.name, null);
      }
    });
    for (const entry of pending) {
      results[entry.name] = resolved.get(entry.name) ?? null;
    }
    return results;
  }

  const resolved = new Map<string, string | null>();
  await mapWithConcurrency(pending, 6, async (entry) => {
    try {
      const url = await resolveDirectDishPhoto(entry.name, entry.key);
      resolved.set(entry.name, url);
    } catch (error) {
      console.error("Dish photo lookup failed", entry.name, error);
      resolved.set(entry.name, null);
    }
  });

  for (const entry of pending) {
    results[entry.name] = resolved.get(entry.name) ?? null;
  }
  return results;
}
