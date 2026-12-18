"use client";

import {
  useActionState,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import Link from "next/link";
import {
  AlertIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  CopyIcon,
  DownloadIcon,
  PlusIcon,
  QrCodeIcon,
  SparklesIcon,
  TrashIcon,
} from "@/components/icons";
import { DietaryMark } from "@/components/menu/menu-badges";
import { buttonClass, inputClass, labelClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import {
  requestDishPhotos,
  type DishPhotoLookup,
} from "@/lib/dish-photos-client";
import {
  DIETARY_OPTIONS,
  MENU_TAG_OPTIONS,
  inferDietaryFromName,
  normalizeDietary,
  normalizeMenuTags,
  type DietaryValue,
  type MenuTag,
} from "@/lib/menu-details";
import {
  ACCENT_COLOR_OPTIONS,
  CARD_STYLE_OPTIONS,
  MENU_THEME_OPTIONS,
  accentColorOption,
  cardStyleOption,
  menuThemeCssVars,
  menuThemeOption,
  qrCardClasses,
  type AccentColorKey,
  type CardStyleKey,
  type MenuThemeKey,
} from "@/lib/menu-themes";
import {
  createRestaurantAction,
  type CreatedTableQr,
  type CreateRestaurantState,
} from "./actions";

const initialState: CreateRestaurantState = { status: "idle" };

const STORE_CATEGORIES = [
  "Restaurant",
  "Cafe",
  "Bakery",
  "Bar",
  "Food Court",
  "Cloud Kitchen",
];

type DraftItem = {
  id: string;
  name: string;
  category: string;
  price: string;
  dietary: DietaryValue | "";
  tags: MenuTag[];
  imageUrl?: string;
  imageStatus?: "idle" | "loading" | "done" | "none";
};

function normalizeDishName(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function dishLookupKey(value: string) {
  return normalizeDishName(value).toLowerCase();
}

// Deterministic ids keep the first server render and client hydration in sync.
let draftItemSequence = 0;
function nextDraftItemId() {
  draftItemSequence += 1;
  return `dish-${draftItemSequence}`;
}

function newItem(): DraftItem {
  return {
    id: nextDraftItemId(),
    name: "",
    category: "Mains",
    price: "",
    dietary: "",
    tags: [],
    imageUrl: "",
    imageStatus: "idle",
  };
}

/** Stable first row so SSR and client hydration render identical ids. */
function initialItems(): DraftItem[] {
  return [
    {
      id: "dish-initial",
      name: "",
      category: "Mains",
      price: "",
      dietary: "",
      tags: [],
      imageUrl: "",
      imageStatus: "idle",
    },
  ];
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (inQuotes && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

function detectDelimiter(text: string): string {
  const sample = text.split(/\r?\n/).find((line) => line.trim()) ?? "";
  const counts: Array<[string, number]> = [
    ["\t", (sample.match(/\t/g) ?? []).length],
    ["|", (sample.match(/\|/g) ?? []).length],
    [",", (sample.match(/,/g) ?? []).length],
    [";", (sample.match(/;/g) ?? []).length],
  ];
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : ",";
}

function findColumn(headers: string[], patterns: RegExp[]): number {
  for (const pattern of patterns) {
    const index = headers.findIndex((header) => pattern.test(header));
    if (index >= 0) return index;
  }
  return -1;
}

function parsePastedList(text: string): DraftItem[] {
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (rows.length === 0) return [];

  const delimiter = detectDelimiter(text);
  const rawRows = rows.map((row) => splitDelimitedLine(row, delimiter));
  const header = rawRows[0].map((cell) => cell.toLowerCase());
  const hasHeader =
    header.some((cell) => /^(?:(?:dish|item|menu)\s+)?name$|^dish$|^item$/.test(cell)) &&
    header.some((cell) => /price|rate|amount|cost/.test(cell));

  let nameIndex = 0;
  let categoryIndex = 1;
  let priceIndex = 2;
  let dietaryIndex = 3;
  let tagsIndex = -1;
  let dataRows = rawRows;

  if (hasHeader) {
    nameIndex = findColumn(header, [/name/, /dish/, /item/]);
    categoryIndex = findColumn(header, [/category/, /section/, /course/]);
    priceIndex = findColumn(header, [/price/, /rate/, /amount/, /cost/]);
    dietaryIndex = findColumn(header, [/food\s*type/, /diet/, /veg/, /food/]);
    tagsIndex = findColumn(header, [/tags?/, /labels?/]);
    if (nameIndex < 0) nameIndex = 0;
    if (priceIndex < 0) priceIndex = header.length >= 3 ? 2 : 1;
    dataRows = rawRows.slice(1);
  }

  const items: DraftItem[] = [];
  for (const parts of dataRows) {
    const name = (parts[nameIndex] ?? "").trim();
    if (!name) continue;
    let category = "Mains";
    let price = "0";
    let dietary: DietaryValue | "" = "";
    let tags: MenuTag[] = [];

    if (hasHeader) {
      category = (categoryIndex >= 0 ? parts[categoryIndex] : "")?.trim() || "Mains";
      const priceDigits = (parts[priceIndex] ?? "").replace(/[^\d.]/g, "");
      price = priceDigits || "0";
      dietary = normalizeDietary(dietaryIndex >= 0 ? parts[dietaryIndex] : "") ?? "";
      tags = normalizeMenuTags(tagsIndex >= 0 ? parts[tagsIndex] ?? "" : "");
    } else if (parts.length >= 3) {
      category = parts[1] || "Mains";
      price = (parts[2] ?? "").replace(/[^\d.]/g, "") || "0";
      dietary = normalizeDietary(parts[3] ?? "") ?? "";
      if (parts.length >= 5) tags = normalizeMenuTags(parts[4] ?? "");
    } else {
      const maybePrice = (parts[1] ?? "").replace(/[^\d.]/g, "");
      if (/\d/.test(parts[1] ?? "")) {
        price = maybePrice || "0";
      } else {
        category = parts[1] || "Mains";
      }
      dietary = normalizeDietary(parts[2] ?? "") ?? "";
    }

    if (!dietary) {
      dietary = inferDietaryFromName(name) ?? "";
    }
    items.push({
      id: nextDraftItemId(),
      name: name.slice(0, 100),
      category: category.slice(0, 60),
      price,
      dietary,
      tags,
      imageUrl: "",
      imageStatus: "idle",
    });
  }
  return items;
}

type AiPhoto = {
  id: string;
  name: string;
  preview: string;
  base64: string;
};

async function compressMenuPhoto(file: File): Promise<AiPhoto> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 1280;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
  return {
    id: Math.random().toString(36).slice(2, 9),
    name: file.name,
    preview: dataUrl,
    base64: dataUrl.split(",")[1] ?? "",
  };
}

export function NewRestaurantWizard({
  aiScanEnabled = false,
}: {
  aiScanEnabled?: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    createRestaurantAction,
    initialState,
  );
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [tableCount, setTableCount] = useState("6");
  const [address, setAddress] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [storeCategory, setStoreCategory] = useState("Restaurant");
  const [menuTheme, setMenuTheme] = useState<MenuThemeKey>("classic");
  const [accentColor, setAccentColor] = useState<AccentColorKey>("forest");
  const [cardStyle, setCardStyle] = useState<CardStyleKey>("classic");
  const [menuMode, setMenuMode] = useState<"manual" | "paste" | "ai">(
    "manual",
  );
  const [items, setItems] = useState<DraftItem[]>(initialItems);
  const [pasteText, setPasteText] = useState("");
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [aiPhotos, setAiPhotos] = useState<AiPhoto[]>([]);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const csvFileRef = useRef<HTMLInputElement | null>(null);
  const photoCacheRef = useRef<Map<string, string | null>>(new Map());
  const deepRequestedRef = useRef<Set<string>>(new Set());

  function copyValue(key: string, value: string) {
    if (!value) return;
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(
      () => setCopiedKey((current) => (current === key ? null : current)),
      1800,
    );
  }

  async function handleMenuFile(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    setCsvError(null);
    if (file.size > 2 * 1024 * 1024) {
      setCsvError("That file is over 2 MB. Export a smaller CSV and try again.");
      return;
    }
    if (!/\.(csv|tsv|txt)$/i.test(file.name)) {
      setCsvError("Upload a CSV or TSV file (export from Google Sheets or Excel as CSV).");
      return;
    }
    try {
      const text = await file.text();
      const parsed = parsePastedList(text);
      if (parsed.length === 0) {
        setCsvError(
          "No dishes were found in that file. Use columns like Dish name, Category, Price, Food type, Tags.",
        );
        return;
      }
      setCsvFileName(file.name);
      setPasteText(text);
      setItems(parsed);
    } catch {
      setCsvError("That file could not be read. Save it as CSV and try again.");
    } finally {
      if (csvFileRef.current) csvFileRef.current.value = "";
    }
  }

  function downloadCsvTemplate() {
    const csv =
      "Dish name,Category,Price,Food type,Tags\n" +
      "Paneer Tikka Masala,Starters,290,Veg,Bestseller\n" +
      "Chicken Biryani,Mains,340,Non-veg,Spicy\n" +
      "Masala Chai,Beverages,60,Veg,\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "taplink-menu-template.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  useEffect(() => {
    if (menuMode !== "paste") return;
    const names = parsePastedList(pasteText).map((item) => item.name);
    if (names.length === 0) return;
    const fastTimer = window.setTimeout(() => {
      void fetchPhotosFor(names, { deep: false });
    }, 700);
    const deepTimer = window.setTimeout(() => {
      void deepLookupFor(names);
    }, 2600);
    return () => {
      window.clearTimeout(fastTimer);
      window.clearTimeout(deepTimer);
    };
    // fetchPhotosFor and deepLookupFor only read refs and state setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pasteText, menuMode]);

  if (state.status === "success") {
    const loginText = state.initialPassword
      ? `${state.ownerEmail} / ${state.initialPassword}`
      : state.ownerEmail;
    const cardTheme = qrCardClasses(state.cardStyle);
    const tables: CreatedTableQr[] = state.tables ?? [];
    const firstTable = tables[0] ?? null;

    function downloadAllTables() {
      tables.forEach((table, index) => {
        window.setTimeout(() => {
          const link = document.createElement("a");
          link.href = table.qrPngUrl;
          link.download = table.downloadName;
          document.body.appendChild(link);
          link.click();
          link.remove();
        }, index * 200);
      });
    }

    return (
      <div className="space-y-4">
        <ol className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <li className="font-mono text-ink/35">1. Details &amp; Menu</li>
          <li className="font-mono text-ink/20">→</li>
          <li className="font-mono text-ink/35">2. Category &amp; Theme</li>
          <li className="font-mono text-ink/20">→</li>
          <li className="font-mono text-ink">3. Output</li>
        </ol>

        <div className="ticket rounded-2xl p-5 sm:p-7">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-forest text-cream">
              <CheckCircleIcon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-2xl font-medium text-ink">
                {state.venueName} is ready
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink/55">
                {state.tableCount} table QR codes and {state.itemCount} menu
                items are live. Save the owner login below, then test the
                customer menu and the owner order panel.
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-ink/10 bg-cream/40 p-4">
              <p className="font-mono text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-ink/40">
                Owner login ID
              </p>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="break-all text-sm font-medium text-ink">
                  {state.ownerEmail}
                </span>
                <button
                  type="button"
                  onClick={() => copyValue("email", state.ownerEmail)}
                  className={buttonClass("secondary", "sm", "shrink-0 px-2.5")}
                  aria-label="Copy owner email"
                >
                  <CopyIcon className="h-3.5 w-3.5" />
                  {copiedKey === "email" ? "Copied" : "Copy"}
                </button>
              </div>
              <p className="mt-1 text-[0.7rem] text-ink/40">
                Sign in at /login with this email.
              </p>
            </div>
            <div className="rounded-xl border border-ink/10 bg-cream/40 p-4">
              <p className="font-mono text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-ink/40">
                Owner password
              </p>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="break-all font-mono text-sm text-ink">
                  {state.initialPassword ?? "Existing password unchanged"}
                </span>
                {state.initialPassword && (
                  <button
                    type="button"
                    onClick={() =>
                      copyValue("password", state.initialPassword ?? "")
                    }
                    className={buttonClass("secondary", "sm", "shrink-0 px-2.5")}
                    aria-label="Copy owner password"
                  >
                    <CopyIcon className="h-3.5 w-3.5" />
                    {copiedKey === "password" ? "Copied" : "Copy"}
                  </button>
                )}
              </div>
              <p className="mt-1 text-[0.7rem] text-ink/40">
                Shown once. Copy it now; it cannot be recovered later.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => copyValue("login", loginText)}
              className={buttonClass("primary", "sm")}
            >
              <CopyIcon className="h-3.5 w-3.5" />
              {copiedKey === "login"
                ? "Login details copied"
                : "Copy login details"}
            </button>
            <Link
              href={`/admin/restaurants/${state.venueId}/qrs`}
              className={buttonClass("secondary", "sm")}
            >
              Open full QR page
            </Link>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-ink/10 pt-4">
            {firstTable && (
              <a
                href={`/t/${firstTable.code}`}
                target="_blank"
                rel="noreferrer"
                className={buttonClass("primary", "sm")}
              >
                Test Customer Menu
                <ArrowRightIcon className="arrow-step h-4 w-4" />
              </a>
            )}
            <a
              href={`/admin/restaurants/${state.venueId}/panel`}
              target="_blank"
              rel="noreferrer"
              className={buttonClass("secondary", "sm")}
            >
              Test Owner Order Panel
            </a>
            <span className="max-w-md text-xs leading-relaxed text-ink/40">
              Place a test order from the customer menu, then move it through
              New → Preparing → Served on the owner panel.
            </span>
          </div>
        </div>

        <div className="ticket rounded-2xl p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs text-ink/40">
                Table QR codes · {cardStyleOption(state.cardStyle).label}
              </p>
              <h2 className="mt-1 text-xl font-medium text-ink">
                {state.tables?.length ?? 0} table QRs ready to download
              </h2>
              <p className="mt-1 max-w-xl text-xs leading-relaxed text-ink/45">
                Every QR opens the customer menu for that table. Download PNGs
                for print, or come back to the full QR page anytime.
              </p>
            </div>
            <button
              type="button"
              onClick={downloadAllTables}
              disabled={!state.tables?.length}
              className={buttonClass("secondary", "sm")}
            >
              <DownloadIcon className="h-3.5 w-3.5" />
              Download all PNGs
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {(state.tables ?? []).map((table) => (
              <article key={table.code} className={cardTheme.card}>
                <div className="flex items-center justify-between gap-2">
                  <span className={cardTheme.badge}>{table.name}</span>
                  <span className={cn("font-mono text-[0.68rem]", cardTheme.meta)}>
                    /{table.code}
                  </span>
                </div>
                <div className="mx-auto mt-3 w-full max-w-[10rem] rounded-lg border border-ink/10 bg-white p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={table.qrSvgUrl}
                    alt={`QR code for ${table.name}`}
                    className="aspect-square w-full"
                  />
                </div>
                <p
                  className={cn(
                    "mt-3 truncate text-center font-mono text-[0.68rem]",
                    cardTheme.sub,
                  )}
                >
                  /t/{table.code}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <a
                    href={table.qrPngUrl}
                    className={buttonClass("secondary", "sm", "px-3")}
                  >
                    <DownloadIcon className="h-3.5 w-3.5" />
                    PNG
                  </a>
                  <a
                    href={`/t/${table.code}`}
                    target="_blank"
                    rel="noreferrer"
                    className={buttonClass("secondary", "sm", "px-3")}
                  >
                    Menu
                  </a>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap gap-3 border-t border-ink/10 pt-4 text-[13px] font-medium">
            <Link href="/admin/restaurants" className="text-forest hover:underline">
              Back to Menu Card
            </Link>
            <Link
              href="/admin/restaurants/new"
              className="text-ink/50 hover:text-ink"
            >
              Add another restaurant
            </Link>
          </div>
        </div>
      </div>
    );
  }

  function updateItem(id: string, patch: Partial<DraftItem>) {
    setItems((previous) =>
      previous.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }

  function applyPhotoResults(results: DishPhotoLookup) {
    const byKey = new Map<string, string | null>();
    for (const [name, url] of Object.entries(results)) {
      const key = dishLookupKey(name);
      const value = url || null;
      photoCacheRef.current.set(key, value);
      byKey.set(key, value);
    }
    if (byKey.size === 0) return;
    setItems((previous) =>
      previous.map((item) => {
        const key = dishLookupKey(item.name);
        if (!byKey.has(key)) return item;
        const url = byKey.get(key);
        return {
          ...item,
          imageUrl: url || "",
          imageStatus: url ? "done" : "none",
        };
      }),
    );
  }

  /**
   * Attach dish photos by name. Cached results apply instantly; new names are
   * looked up in small chunks and rows fill in as each chunk returns. The fast
   * pass never waits on an LLM. A background deep pass then asks the free LLM
   * chain for better search phrases and pops photos in when it finds them.
   */
  async function fetchPhotosFor(
    rawNames: string[],
    options: { deep?: boolean } = {},
  ) {
    const allowDeep = options.deep !== false;
    const names = [
      ...new Set(
        rawNames
          .map(normalizeDishName)
          .filter((name) => name.length >= 2),
      ),
    ];
    if (names.length === 0) return;

    const toFetch: string[] = [];
    const cachedNow: DishPhotoLookup = {};
    for (const name of names) {
      const key = dishLookupKey(name);
      if (photoCacheRef.current.has(key)) {
        cachedNow[name] = photoCacheRef.current.get(key) ?? null;
      } else {
        toFetch.push(name);
      }
    }
    // Re-apply known photos too: rows created later (like a pasted list) may
    // reuse a dish name that was already looked up earlier in this session.
    if (Object.keys(cachedNow).length > 0) applyPhotoResults(cachedNow);

    if (toFetch.length === 0) {
      if (allowDeep) void deepLookupFor(names);
      return;
    }

    const pendingKeys = new Set(toFetch.map(dishLookupKey));
    setItems((previous) =>
      previous.map((item) => {
        if (!pendingKeys.has(dishLookupKey(item.name))) return item;
        if (item.imageUrl) return item;
        return { ...item, imageStatus: "loading" };
      }),
    );

    await requestDishPhotos(toFetch, applyPhotoResults);

    // Anything still pending either resolved without a chunk or failed
    // transiently, so leave it ready for a retry.
    setItems((previous) =>
      previous.map((item) => {
        if (item.imageStatus !== "loading") return item;
        const key = dishLookupKey(item.name);
        if (!photoCacheRef.current.has(key)) {
          return { ...item, imageStatus: "idle" };
        }
        const url = photoCacheRef.current.get(key);
        return {
          ...item,
          imageUrl: url || "",
          imageStatus: url ? "done" : "none",
        };
      }),
    );

    if (allowDeep) void deepLookupFor(toFetch);
  }

  /** Background LLM-assisted pass for dishes the fast pass could not find. */
  async function deepLookupFor(rawNames: string[]) {
    const names = [
      ...new Set(
        rawNames
          .map(normalizeDishName)
          .filter((name) => name.length >= 2),
      ),
    ];
    const pending = names.filter((name) => {
      const key = dishLookupKey(name);
      if (photoCacheRef.current.get(key)) return false;
      if (deepRequestedRef.current.has(key)) return false;
      return true;
    });
    if (pending.length === 0) return;
    for (const name of pending) {
      deepRequestedRef.current.add(dishLookupKey(name));
    }

    await requestDishPhotos(
      pending,
      (chunk) => {
        const found: DishPhotoLookup = {};
        for (const [name, url] of Object.entries(chunk)) {
          if (url) found[name] = url;
        }
        if (Object.keys(found).length > 0) applyPhotoResults(found);
      },
      { deep: true },
    );
  }

  function updateDishName(id: string, value: string) {
    const cacheKey = dishLookupKey(value);
    const cached = photoCacheRef.current.get(cacheKey);
    setItems((previous) =>
      previous.map((item) => {
        if (item.id !== id) return item;
        if (item.name === value) return item;
        const autoPhoto = item.imageUrl?.startsWith("/dish-photo/") ?? false;
        return {
          ...item,
          name: value,
          imageUrl: cached ?? (autoPhoto ? "" : item.imageUrl),
          imageStatus:
            cached === undefined
              ? autoPhoto
                ? "idle"
                : item.imageStatus
              : cached
                ? "done"
                : "none",
        };
      }),
    );
  }

  async function handleAiFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setAiError(null);
    setAiNotice(null);
    const files = Array.from(fileList);
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    const remaining = Math.max(0, 4 - aiPhotos.length);
    if (remaining === 0) {
      setAiError("You can add up to 4 photos at a time.");
      return;
    }
    const chosen = files.slice(0, remaining);
    if (files.length > remaining) {
      setAiError("Only the first 4 photos are kept.");
    }
    const bad = chosen.find((file) => !allowed.includes(file.type));
    if (bad) {
      setAiError("Use JPEG, PNG or WebP menu photos.");
      return;
    }
    const tooBig = chosen.find((file) => file.size > 15 * 1024 * 1024);
    if (tooBig) {
      setAiError("One photo is over 15 MB. Choose a smaller photo.");
      return;
    }
    setAiBusy(true);
    try {
      const compressed: AiPhoto[] = [];
      for (const file of chosen) {
        try {
          compressed.push(await compressMenuPhoto(file));
        } catch {
          setAiError(`Couldn't read ${file.name}. Try a different photo.`);
        }
      }
      if (compressed.length > 0) {
        setAiPhotos((previous) => [...previous, ...compressed].slice(0, 4));
      }
    } finally {
      setAiBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function runAiScan() {
    if (aiBusy || aiPhotos.length === 0) return;
    setAiError(null);
    setAiNotice(null);
    setAiBusy(true);
    try {
      const response = await fetch("/api/admin/menu-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          images: aiPhotos.map((photo) => ({
            mimeType: "image/jpeg",
            data: photo.base64,
          })),
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        items?: Array<{
          name: string;
          category: string;
          price: number;
          dietary?: string | null;
          tags?: string[];
        }>;
        error?: string;
      } | null;
      if (!response.ok || !payload?.ok || !Array.isArray(payload.items)) {
        setAiError(
          payload?.error ??
            "AI photo scan failed. Try again or add items manually.",
        );
        return;
      }
      const detected: DraftItem[] = payload.items.map((item) => ({
        id: nextDraftItemId(),
        name: item.name,
        category: item.category || "Mains",
        price: String(item.price ?? 0),
        dietary:
          normalizeDietary(item.dietary) ??
          inferDietaryFromName(item.name) ??
          "",
        tags: normalizeMenuTags(item.tags),
        imageUrl: "",
        imageStatus: "loading",
      }));
      if (detected.length === 0) {
        setAiError(
          "No dishes were found in those photos. Try a clearer photo.",
        );
        return;
      }
      setItems(detected);
      setMenuMode("manual");
      setAiNotice(
        `Detected ${detected.length} ${detected.length === 1 ? "dish" : "dishes"} from ${aiPhotos.length} ${aiPhotos.length === 1 ? "photo" : "photos"}. Dish photos are being added below; review food types, tags and prices before continuing.`,
      );
      void fetchPhotosFor(detected.map((item) => item.name));
    } catch {
      setAiError("AI photo scan timed out. Check your connection and try again.");
    } finally {
      setAiBusy(false);
    }
  }

  function toggleItemTag(id: string, tag: MenuTag) {
    setItems((previous) =>
      previous.map((item) =>
        item.id === id
          ? {
              ...item,
              tags: item.tags.includes(tag)
                ? item.tags.filter((entry) => entry !== tag)
                : [...item.tags, tag],
            }
          : item,
      ),
    );
  }

  function autoInferDietary(id: string, rawName: string) {
    const guessed = inferDietaryFromName(rawName);
    if (!guessed) return;
    setItems((previous) =>
      previous.map((item) =>
        item.id === id && !item.dietary ? { ...item, dietary: guessed } : item,
      ),
    );
  }

  function validItems() {
    return items
      .map((item) => ({
        name: item.name.trim(),
        category: item.category.trim() || "Mains",
        price: Number(item.price),
        dietary: item.dietary || undefined,
        tags: item.tags,
        imageUrl: item.imageUrl?.startsWith("/dish-photo/")
          ? item.imageUrl
          : undefined,
      }))
      .filter(
        (item) =>
          item.name.length > 0 &&
          Number.isFinite(item.price) &&
          item.price >= 0,
      );
  }

  function goNext() {
    setError(null);
    if (step === 1) {
      if (name.trim().length < 2) return setError("Enter the restaurant name.");
      if (phone.trim().length < 6) return setError("Enter a contact phone number.");
      const count = Number(tableCount);
      if (!Number.isInteger(count) || count < 1 || count > 60) {
        return setError("Tables must be a whole number between 1 and 60.");
      }
      if (address.trim().length < 3) return setError("Enter the location or address.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail.trim())) {
        return setError("Enter a valid owner email for dashboard login.");
      }
      if (validItems().length === 0) {
        return setError("Add at least one menu item with a name and price.");
      }
      setStep(2);
    }
  }

  const itemCount = validItems().length;
  const stepLabels = ["1. Details & Menu", "2. Category & Theme", "3. Output"];
  const themePreviewVars = menuThemeCssVars(menuTheme, accentColor) as CSSProperties;
  const previewTheme = menuThemeOption(menuTheme);
  const previewAccent = accentColorOption(accentColor);

  return (
    <form action={formAction} className="ticket rounded-2xl p-5 sm:p-7">
      <input type="hidden" name="itemsJson" value={JSON.stringify(validItems())} readOnly />
      <input type="hidden" name="menuTheme" value={menuTheme} />
      <input type="hidden" name="accentColor" value={accentColor} />
      <input type="hidden" name="cardStyle" value={cardStyle} />

      <ol className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        {stepLabels.map((label, index) => {
          const number = (index + 1) as 1 | 2 | 3;
          return (
            <li
              key={label}
              className={cn(
                "font-mono",
                step === number ? "text-ink" : "text-ink/35",
              )}
            >
              {label}
              {index < stepLabels.length - 1 && (
                <span className="ml-3 text-ink/20">→</span>
              )}
            </li>
          );
        })}
      </ol>

      {(error || state.status === "error") && (
        <p
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-coral/20 bg-coral/[0.06] px-3 py-2 text-sm leading-relaxed text-coral-deep"
        >
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          {error ?? (state.status === "error" ? state.message : "")}
        </p>
      )}

      <div className={cn("mt-5 space-y-5", step !== 1 && "hidden")}>
        <h2 className="text-xl font-medium text-ink">
          Restaurant details and menu
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="r-name" className={labelClass}>
              Restaurant name
            </label>
            <input
              id="r-name"
              name="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              placeholder="e.g. Spice & Co. Dining"
              className={inputClass}
              required
            />
          </div>
          <div>
            <label htmlFor="r-phone" className={labelClass}>
              Contact / phone
            </label>
            <input
              id="r-phone"
              name="phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              maxLength={30}
              placeholder="+91 98200 11223"
              className={inputClass}
              required
            />
          </div>
          <div>
            <label htmlFor="r-tables" className={labelClass}>
              Number of tables
            </label>
            <input
              id="r-tables"
              name="tableCount"
              type="number"
              min={1}
              max={60}
              value={tableCount}
              onChange={(event) => setTableCount(event.target.value)}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label htmlFor="r-address" className={labelClass}>
              Location / address
            </label>
            <input
              id="r-address"
              name="address"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              maxLength={200}
              placeholder="e.g. MG Road, Bengaluru"
              className={inputClass}
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="r-email" className={labelClass}>
              Owner email (for owner dashboard login)
            </label>
            <input
              id="r-email"
              name="ownerEmail"
              type="email"
              value={ownerEmail}
              onChange={(event) => setOwnerEmail(event.target.value)}
              maxLength={254}
              placeholder="owner@restaurant.com"
              className={inputClass}
              required
            />
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-ink">Menu items</p>
            <div className="flex gap-1 rounded-lg border border-ink/10 bg-cream/50 p-1">
              {(["manual", "paste", "ai"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setMenuMode(mode);
                    setAiError(null);
                  }}
                  aria-pressed={menuMode === mode}
                  className={cn(
                    "min-h-8 rounded-md px-3 text-xs font-medium transition",
                    menuMode === mode
                      ? "bg-forest-deep text-cream"
                      : "text-ink/55 hover:text-ink",
                  )}
                >
                  {mode === "manual"
                    ? "Manual"
                    : mode === "paste"
                      ? "Sheet / CSV"
                      : "AI Photo Scan"}
                </button>
              ))}
            </div>
          </div>

          {aiNotice && (
            <p
              role="status"
              className="mt-3 flex items-start gap-2 rounded-lg border border-forest/20 bg-forest/[0.05] px-3 py-2 text-xs leading-relaxed text-forest"
            >
              <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
              {aiNotice}
            </p>
          )}

          {menuMode === "manual" ? (
            <div className="mt-3 space-y-2">
              {items.map((item, index) => (
                <div
                  key={item.id}
                  className="flex items-start gap-2 rounded-lg border border-ink/10 bg-cream/30 p-3"
                >
                  <div
                    className="mt-[1.65rem] grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-ink/10 bg-paper"
                    title={
                      item.imageUrl
                        ? "Dish photo added automatically"
                        : item.imageStatus === "loading"
                          ? "Finding dish photo"
                          : "No dish photo found"
                    }
                  >
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : item.imageStatus === "loading" ? (
                      <span
                        className="block h-full w-full animate-shimmer"
                        aria-hidden="true"
                      />
                    ) : (
                      <SparklesIcon
                        className="h-4 w-4 text-ink/20"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="grid gap-2 sm:grid-cols-[1.4fr_1fr_0.7fr_auto] sm:items-end">
                      <div>
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <label
                            htmlFor={`item-name-${item.id}`}
                            className="text-[13px] font-medium text-ink/60"
                          >
                            Dish {index + 1}
                          </label>
                          <div className="flex items-center gap-1.5">
                            <DietaryMark
                              dietary={item.dietary || undefined}
                              size="sm"
                            />
                            <select
                              aria-label={`Food type for dish ${index + 1}`}
                              value={item.dietary}
                              onChange={(event) =>
                                updateItem(item.id, {
                                  dietary: event.target
                                    .value as DraftItem["dietary"],
                                })
                              }
                              className="h-6 rounded-md border border-ink/10 bg-paper px-1.5 text-[0.66rem] font-medium text-ink/60 outline-none transition focus:border-forest/40"
                            >
                              <option value="">Food type</option>
                              {DIETARY_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <input
                          id={`item-name-${item.id}`}
                          value={item.name}
                          onChange={(event) =>
                            updateDishName(item.id, event.target.value)
                          }
                          onBlur={(event) => {
                            const value = event.target.value;
                            autoInferDietary(item.id, value);
                            if (normalizeDishName(value).length >= 2) {
                              void fetchPhotosFor([value]);
                            }
                          }}
                          maxLength={100}
                          placeholder="Dish name"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor={`item-cat-${item.id}`} className={labelClass}>
                          Category
                        </label>
                        <input
                          id={`item-cat-${item.id}`}
                          value={item.category}
                          onChange={(event) =>
                            updateItem(item.id, { category: event.target.value })
                          }
                          maxLength={60}
                          placeholder="Mains"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor={`item-price-${item.id}`} className={labelClass}>
                          Price
                        </label>
                        <input
                          id={`item-price-${item.id}`}
                          type="number"
                          min={0}
                          step="1"
                          value={item.price}
                          onChange={(event) =>
                            updateItem(item.id, { price: event.target.value })
                          }
                          placeholder="280"
                          className={inputClass}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setItems((previous) =>
                            previous.length > 1
                              ? previous.filter((row) => row.id !== item.id)
                              : previous,
                          )
                        }
                        aria-label={`Remove dish ${index + 1}`}
                        className="grid h-10 w-10 place-items-center rounded-lg border border-ink/10 text-ink/40 transition hover:border-coral/30 hover:text-coral-deep"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="mr-0.5 text-[0.66rem] font-medium text-ink/35">
                        Tags
                      </span>
                      {MENU_TAG_OPTIONS.map((option) => {
                        const active = item.tags.includes(option.value);
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => toggleItemTag(item.id, option.value)}
                            aria-pressed={active}
                            className={cn(
                              "min-h-7 rounded-full border px-2.5 text-[0.68rem] font-medium transition",
                              active
                                ? "border-forest bg-forest/[0.07] text-forest"
                                : "border-ink/10 bg-paper text-ink/45 hover:border-forest/30",
                            )}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setItems((previous) => [...previous, newItem()])}
                  className={buttonClass("secondary", "sm")}
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                  Add dish
                </button>
                <span className="text-xs text-ink/40">
                  Dish photos and food types are filled automatically. Tags are
                  optional.
                </span>
              </div>
            </div>
          ) : menuMode === "paste" ? (
            <div className="mt-3 space-y-3">
              <div className="rounded-xl border border-dashed border-ink/15 bg-cream/30 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={csvFileRef}
                    id="menu-csv"
                    type="file"
                    accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
                    onChange={(event) => void handleMenuFile(event.target.files)}
                    className="sr-only"
                  />
                  <label
                    htmlFor="menu-csv"
                    className={buttonClass("secondary", "sm", "cursor-pointer")}
                  >
                    <PlusIcon className="h-3.5 w-3.5" />
                    Upload CSV / TSV
                  </label>
                  <button
                    type="button"
                    onClick={downloadCsvTemplate}
                    className={buttonClass("secondary", "sm")}
                  >
                    <DownloadIcon className="h-3.5 w-3.5" />
                    Download template
                  </button>
                  {csvFileName && (
                    <span className="rounded-full border border-forest/20 bg-forest/[0.05] px-2.5 py-1 text-[0.68rem] font-medium text-forest">
                      {csvFileName}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-ink/45">
                  Export your Google Sheet or Excel menu as CSV. Columns: Dish
                  name, Category, Price, Food type, Tags. No file handy? Paste
                  the rows below instead.
                </p>
                {csvError && (
                  <p
                    role="alert"
                    className="mt-3 flex items-start gap-2 rounded-lg border border-coral/20 bg-coral/[0.06] px-3 py-2 text-xs leading-relaxed text-coral-deep"
                  >
                    <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                    {csvError}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="paste-menu" className={labelClass}>
                  Or paste rows: Name, Category, Price, Food type, Tags (optional)
                </label>
                <textarea
                  id="paste-menu"
                  value={pasteText}
                  onChange={(event) => {
                    const value = event.target.value;
                    setPasteText(value);
                    setCsvFileName(null);
                    setCsvError(null);
                    setItems(
                      value.trim() ? parsePastedList(value) : [newItem()],
                    );
                  }}
                  rows={6}
                  placeholder={"Dish name,Category,Price,Food type,Tags\nPaneer Tikka Masala,Starters,290,Veg,Bestseller\nChicken Biryani,Mains,340,Non-veg,Spicy\nMasala Chai,Beverages,60,Veg,"}
                  className={`${inputClass} font-mono text-xs`}
                />
              </div>
              <p className="text-xs text-ink/45">
                {itemCount} {itemCount === 1 ? "dish" : "dishes"} parsed. Dish
                photos and food types are filled automatically, and you can
                edit every row in the Manual tab.
              </p>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              {!aiScanEnabled ? (
                <p className="rounded-lg border border-ink/10 bg-cream/40 px-3 py-3 text-xs leading-relaxed text-ink/55">
                  AI photo scan is not configured on this deployment yet. Add a{" "}
                  <span className="font-mono text-ink/70">GEMINI_API_KEY</span>{" "}
                  environment variable to enable one-click menu import from
                  photos. You can keep adding dishes manually or import a CSV.
                </p>
              ) : (
                <>
                  <div className="rounded-xl border border-dashed border-ink/15 bg-cream/30 p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        ref={fileInputRef}
                        id="menu-photos"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        onChange={(event) =>
                          void handleAiFiles(event.target.files)
                        }
                        className="sr-only"
                      />
                      <label
                        htmlFor="menu-photos"
                        className={buttonClass("secondary", "sm", "cursor-pointer")}
                      >
                        <PlusIcon className="h-3.5 w-3.5" />
                        Choose menu photos
                      </label>
                      <span className="text-xs text-ink/45">
                        Up to 4 photos (JPEG, PNG or WebP). Printed or
                        handwritten menus work best.
                      </span>
                    </div>

                    {aiPhotos.length > 0 && (
                      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {aiPhotos.map((photo) => (
                          <div
                            key={photo.id}
                            className="relative overflow-hidden rounded-lg border border-ink/10 bg-white"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={photo.preview}
                              alt={photo.name}
                              className="h-28 w-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setAiPhotos((previous) =>
                                  previous.filter((row) => row.id !== photo.id),
                                )
                              }
                              aria-label={`Remove ${photo.name}`}
                              className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-md border border-ink/15 bg-paper/95 text-ink/60 transition hover:text-coral-deep"
                            >
                              <TrashIcon className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {aiError && (
                      <p
                        role="alert"
                        className="mt-3 flex items-start gap-2 rounded-lg border border-coral/20 bg-coral/[0.06] px-3 py-2 text-xs leading-relaxed text-coral-deep"
                      >
                        <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                        {aiError}
                      </p>
                    )}

                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void runAiScan()}
                        disabled={aiBusy || aiPhotos.length === 0}
                        className={buttonClass("primary", "md")}
                      >
                        <SparklesIcon className="h-4 w-4" />
                        {aiBusy
                          ? "Reading menu photos…"
                          : "Detect menu items with AI"}
                      </button>
                      <span className="text-xs text-ink/45">
                        {aiPhotos.length} of 4 photos added
                      </span>
                    </div>
                    <p className="mt-3 text-[0.7rem] leading-relaxed text-ink/40">
                      Photos are sent to Google Gemini only to extract dish
                      names, categories, prices, food types and tags. Detected
                      dishes are shown as editable rows so you can fix anything
                      before saving.
                    </p>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div className={cn("mt-5 space-y-6", step !== 2 && "hidden")}>
        <div>
          <h2 className="text-xl font-medium text-ink">
            Category &amp; theme
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink/55">
            Pick the venue type, how the customer menu looks, and the style of
            the table cards you will print. You can change these later.
          </p>
        </div>

        <div>
          <p className="font-mono text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-ink/40">
            Venue type
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {STORE_CATEGORIES.map((option) => (
              <label
                key={option}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm transition",
                  storeCategory === option
                    ? "border-forest bg-forest/[0.05] font-medium text-ink"
                    : "border-ink/10 text-ink/60 hover:border-ink/25",
                )}
              >
                <input
                  type="radio"
                  name="storeCategory"
                  value={option}
                  checked={storeCategory === option}
                  onChange={() => setStoreCategory(option)}
                  className="accent-[#16382b]"
                />
                {option}
              </label>
            ))}
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <p className="font-mono text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-ink/40">
              Menu theme
            </p>
            <div
              className="mt-2 space-y-2"
              role="radiogroup"
              aria-label="Menu theme"
            >
              {MENU_THEME_OPTIONS.map((option) => {
                const active = menuTheme === option.key;
                return (
                  <button
                    key={option.key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setMenuTheme(option.key)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl border p-3 text-left transition",
                      active
                        ? "border-forest bg-forest/[0.05]"
                        : "border-ink/10 bg-paper hover:border-forest/30",
                    )}
                  >
                    <span
                      className="flex h-12 w-14 shrink-0 flex-col justify-between rounded-lg border border-ink/10 p-1.5"
                      style={{ backgroundColor: option.background }}
                      aria-hidden="true"
                    >
                      <span
                        className="h-1.5 w-6 rounded-full"
                        style={{ backgroundColor: previewAccent.swatch }}
                      />
                      <span
                        className="h-5 w-full rounded-[4px]"
                        style={{ backgroundColor: option.surface }}
                      />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-ink">
                        {option.label}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-ink/45">
                        {option.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="font-mono text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-ink/40">
              Accent colour
            </p>
            <div
              className="mt-2 grid grid-cols-2 gap-2"
              role="radiogroup"
              aria-label="Accent colour"
            >
              {ACCENT_COLOR_OPTIONS.map((option) => {
                const active = accentColor === option.key;
                return (
                  <button
                    key={option.key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setAccentColor(option.key)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl border p-3 text-left transition",
                      active
                        ? "border-forest bg-forest/[0.05]"
                        : "border-ink/10 bg-paper hover:border-forest/30",
                    )}
                  >
                    <span
                      className="h-5 w-5 shrink-0 rounded-full border border-ink/10"
                      style={{ backgroundColor: option.swatch }}
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-ink">
                        {option.label}
                      </span>
                      <span className="block text-[0.68rem] leading-relaxed text-ink/45">
                        {option.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 rounded-xl border border-ink/10 bg-cream/30 p-4">
              <p className="font-mono text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-ink/40">
                Customer menu preview
              </p>
              <div
                className="mt-3 rounded-xl border border-ink/10 p-4"
                style={{
                  backgroundColor: previewTheme.background,
                  ...themePreviewVars,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-ink">
                    {name || "Your restaurant"}
                  </span>
                  <span
                    className="rounded-md px-2 py-1 text-[0.65rem] font-semibold text-cream"
                    style={{
                      backgroundColor:
                        previewAccent.vars["--color-forest"],
                    }}
                  >
                    Menu
                  </span>
                </div>
                <div
                  className="mt-3 rounded-lg border border-ink/10 p-3"
                  style={{ backgroundColor: previewTheme.surface }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-ink">
                      Paneer Tikka Masala
                    </span>
                    <span className="font-mono text-[0.68rem] text-ink/60">
                      ₹290
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <span
                      className="rounded-full px-2 py-0.5 text-[0.62rem] font-medium text-cream"
                      style={{
                        backgroundColor:
                          previewAccent.vars["--color-forest"],
                      }}
                    >
                      Bestseller
                    </span>
                    <span className="rounded-full border border-ink/10 px-2 py-0.5 text-[0.62rem] text-ink/50">
                      Veg
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div>
          <p className="font-mono text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-ink/40">
            Card / standee style
          </p>
          <div
            className="mt-2 grid gap-2 sm:grid-cols-3"
            role="radiogroup"
            aria-label="Card or standee style"
          >
            {CARD_STYLE_OPTIONS.map((option) => {
              const active = cardStyle === option.key;
              const preview = qrCardClasses(option.key);
              return (
                <button
                  key={option.key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setCardStyle(option.key)}
                  className={cn(
                    "rounded-xl border p-3 text-left transition",
                    active
                      ? "border-forest bg-forest/[0.05]"
                      : "border-ink/10 bg-paper hover:border-forest/30",
                  )}
                >
                  <span
                    className={cn(
                      "flex items-center justify-between gap-2 p-2.5",
                      preview.card,
                    )}
                  >
                    <span className={preview.badge}>Table 1</span>
                    <QrCodeIcon
                      className={cn("h-4 w-4", preview.title)}
                    />
                  </span>
                  <span className="mt-2 block text-sm font-medium text-ink">
                    {option.label}
                  </span>
                  <span className="mt-0.5 block text-[0.7rem] leading-relaxed text-ink/45">
                    {option.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-ink/10 bg-cream/40 p-4">
          <p className="font-mono text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-ink/40">
            Owner login
          </p>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink/50">
            The owner signs in at /login with this email and password. Leave
            the password blank and we will generate one and show it once in the
            output.
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <p className={labelClass}>Owner email</p>
              <p className="flex min-h-10 items-center rounded-lg border border-ink/10 bg-cream/40 px-3.5 text-sm text-ink">
                {ownerEmail}
              </p>
            </div>
            <div>
              <label htmlFor="r-password" className={labelClass}>
                Owner password (optional)
              </label>
              <input
                id="r-password"
                name="ownerPassword"
                type="text"
                value={ownerPassword}
                onChange={(event) => setOwnerPassword(event.target.value)}
                maxLength={100}
                autoComplete="new-password"
                placeholder="Leave blank to generate"
                className={inputClass}
              />
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-ink/45">
            {name || "New restaurant"} · {storeCategory} ·{" "}
            {Number(tableCount) || 0} tables · {itemCount} menu items ·{" "}
            {address || "No address"}
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-5">
        {step === 1 ? (
          <Link
            href="/admin/restaurants"
            className={buttonClass("secondary", "md")}
          >
            Cancel
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setStep(1);
            }}
            className={buttonClass("secondary", "md")}
          >
            Back
          </button>
        )}

        <div className={step !== 1 ? "hidden" : undefined}>
          <button
            type="button"
            onClick={goNext}
            className={buttonClass("primary", "md")}
          >
            Next: Category &amp; theme
            <ArrowRightIcon className="arrow-step h-4 w-4" />
          </button>
        </div>
        <div className={step !== 2 ? "hidden" : undefined}>
          <button
            type="submit"
            disabled={pending}
            className={buttonClass("primary", "md")}
          >
            {pending
              ? "Creating restaurant…"
              : "Create restaurant & show output"}
            <ArrowRightIcon className="arrow-step h-4 w-4" />
          </button>
        </div>
      </div>
    </form>
  );
}
