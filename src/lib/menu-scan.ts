import "server-only";

import {
  normalizeDietary,
  normalizeMenuTags,
  type DietaryValue,
  type MenuTag,
} from "@/lib/menu-details";

export const MENU_SCAN_MAX_IMAGES = 4;
export const MENU_SCAN_MAX_BASE64_CHARS = 6_000_000;
export const MENU_SCAN_ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];

export type ScannedMenuItem = {
  name: string;
  category: string;
  price: number;
  dietary: DietaryValue | null;
  tags: MenuTag[];
};

export type MenuScanErrorCode =
  | "not_configured"
  | "invalid_input"
  | "provider_error"
  | "empty";

export class MenuScanError extends Error {
  code: MenuScanErrorCode;
  constructor(message: string, code: MenuScanErrorCode) {
    super(message);
    this.name = "MenuScanError";
    this.code = code;
  }
}

export function isMenuScanConfigured() {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

/**
 * Parses the model's JSON response into clean menu items. Tolerates code
 * fences, a bare array or an { items: [...] } object, and string prices.
 */
export function parseScannedMenuItems(raw: string): ScannedMenuItem[] {
  let text = raw.trim();
  text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();

  let parsed: unknown = null;
  const attempts = [text];
  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    attempts.push(text.slice(firstBrace, lastBrace + 1));
  }
  const firstBracket = text.indexOf("[");
  const lastBracket = text.lastIndexOf("]");
  if (firstBracket >= 0 && lastBracket > firstBracket) {
    attempts.push(text.slice(firstBracket, lastBracket + 1));
  }

  for (const attempt of attempts) {
    try {
      parsed = JSON.parse(attempt);
      break;
    } catch {
      // Try the next shape.
    }
  }
  if (!parsed) return [];

  const rows: unknown[] = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { items?: unknown }).items)
      ? ((parsed as { items: unknown[] }).items)
      : [];

  const seen = new Set<string>();
  const items: ScannedMenuItem[] = [];

  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const record = row as Record<string, unknown>;
    const name = String(record.name ?? "").trim().slice(0, 100);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const category =
      String(record.category ?? "").trim().slice(0, 60) || "Mains";

    let price = 0;
    const rawPrice = record.price;
    if (typeof rawPrice === "number" && Number.isFinite(rawPrice)) {
      price = rawPrice;
    } else if (typeof rawPrice === "string") {
      const match = rawPrice.replace(/,/g, "").match(/\d+(?:\.\d+)?/);
      price = match ? Number(match[0]) : 0;
    }
    if (!Number.isFinite(price) || price < 0) price = 0;
    price = Math.min(Math.round(price * 100) / 100, 100000);

    const dietary = normalizeDietary(
      record.dietary ?? record.food_type ?? record.foodType,
    );
    const tags = normalizeMenuTags(record.tags);

    items.push({ name, category, price, dietary, tags });
    if (items.length >= 120) break;
  }

  return items;
}

const MENU_SCAN_PROMPT = `You extract a restaurant menu from photos of printed or handwritten menus.
Return JSON only, matching this exact shape:
{"items":[{"name":"Dish name","category":"Short category","price":290,"dietary":"veg","tags":[]}]}

Rules:
- Use the exact dish name as printed.
- Category is a short menu section name such as Starters, Mains, Breads, Desserts, Beverages. Use "Mains" if there is no clear section.
- Price is a single number in Indian Rupees (INR) without any currency symbol. If a dish has two portions, use the lower price. If no price is visible, use 0.
- dietary is "veg", "non_veg", "egg" or null. Use common Indian menu conventions: paneer, vegetables, dal, breads, rice dishes without meat, sweets and drinks are "veg"; chicken, mutton, lamb, fish, prawn, beef, pork are "non_veg"; dishes whose main ingredient is egg (omelette, egg curry, egg biryani) are "egg". If unsure, use null.
- tags may contain only these values: "bestseller" (marked bestseller or popular), "chef_special" (marked chef's special, signature or recommended), "spicy" (marked spicy, or the name clearly indicates heat such as chilli, schezwan, peri peri or mirchi), "new" (marked new). Only add tags that are clearly indicated; otherwise use [].
- Skip restaurant names, addresses, phone numbers, tax lines, discounts and section headers on their own.
- Do not invent dishes that are not visible. Keep each distinct dish once.
- If the photos contain no menu items, return {"items":[]}.
- Return at most 100 items.`;

export async function scanMenuImages(
  images: Array<{ mimeType: string; dataBase64: string }>,
): Promise<ScannedMenuItem[]> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new MenuScanError(
      "AI photo scan is not configured. Add GEMINI_API_KEY to enable it.",
      "not_configured",
    );
  }
  if (images.length === 0) {
    throw new MenuScanError("Add at least one menu photo.", "invalid_input");
  }
  if (images.length > MENU_SCAN_MAX_IMAGES) {
    throw new MenuScanError(
      `Add up to ${MENU_SCAN_MAX_IMAGES} photos at a time.`,
      "invalid_input",
    );
  }

  let totalChars = 0;
  for (const image of images) {
    if (!MENU_SCAN_ALLOWED_MIME.includes(image.mimeType)) {
      throw new MenuScanError(
        "Use JPEG, PNG or WebP photos.",
        "invalid_input",
      );
    }
    if (!/^[A-Za-z0-9+/=]+$/.test(image.dataBase64)) {
      throw new MenuScanError("One of the photos could not be read.", "invalid_input");
    }
    totalChars += image.dataBase64.length;
  }
  if (totalChars > MENU_SCAN_MAX_BASE64_CHARS) {
    throw new MenuScanError(
      "Those photos are too large together. Try fewer or smaller photos.",
      "invalid_input",
    );
  }

  const model =
    process.env.GEMINI_VISION_MODEL?.trim() || "gemini-3.5-flash-lite";

  const body = {
    contents: [
      {
        role: "user",
        parts: [
          { text: MENU_SCAN_PROMPT },
          ...images.map((image) => ({
            inlineData: { mimeType: image.mimeType, data: image.dataBase64 },
          })),
        ],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: "application/json",
    },
  };

  let response: Response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(45000),
      },
    );
  } catch (error) {
    console.error("Menu scan request failed", error);
    throw new MenuScanError(
      "AI photo scan timed out. Check your connection and try again.",
      "provider_error",
    );
  }

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    console.error("Menu scan provider error", response.status, text.slice(0, 400));
    if (response.status === 429) {
      throw new MenuScanError(
        "AI photo scan is busy right now. Try again in a minute.",
        "provider_error",
      );
    }
    if (response.status === 401 || response.status === 403) {
      throw new MenuScanError(
        "AI photo scan key was rejected. Check GEMINI_API_KEY in the deployment environment.",
        "provider_error",
      );
    }
    throw new MenuScanError(
      "AI photo scan could not read those photos. Try clearer photos or add items manually.",
      "provider_error",
    );
  }

  const data = (await response.json().catch(() => null)) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  } | null;

  const text =
    data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("") ?? "";

  const items = parseScannedMenuItems(text);
  if (items.length === 0) {
    throw new MenuScanError(
      "No dishes were found in those photos. Try a clearer photo or add items manually.",
      "empty",
    );
  }
  return items;
}
