import "server-only";

/**
 * Free LLM helper for dish photo search. It turns messy menu names (portion
 * sizes, brand-style names, regional names) into a short photo search phrase.
 *
 * Priority:
 *  1. Z.ai / Zhipu GLM free Flash model when ZAI_API_KEY (or ZHIPU_API_KEY /
 *     GLM_API_KEY) is configured.
 *  2. Google Gemini (already used for menu photo import) as a fallback so the
 *     lookup works before a GLM key is added.
 *
 * It always resolves quickly and never throws: if no provider is configured
 * or the call fails, photo lookup simply uses the dish name as typed.
 */

const DEFAULT_GLM_MODELS = ["glm-4.7-flash", "glm-4.5-flash"];
let workingGlmModel: string | null = null;

function glmApiKey() {
  return (
    process.env.ZAI_API_KEY?.trim() ||
    process.env.ZHIPU_API_KEY?.trim() ||
    process.env.GLM_API_KEY?.trim() ||
    ""
  );
}

function geminiApiKey() {
  return process.env.GEMINI_API_KEY?.trim() || "";
}

export function isGlmConfigured() {
  return Boolean(glmApiKey());
}

export function isDishQueryAiConfigured() {
  return Boolean(glmApiKey() || geminiApiKey());
}

function glmApiBase() {
  return (
    process.env.GLM_API_BASE_URL?.trim() || "https://api.z.ai/api/paas/v4"
  ).replace(/\/+$/, "");
}

function glmModelCandidates() {
  const configured = process.env.GLM_MODEL?.trim();
  if (configured) return [configured];
  if (workingGlmModel) {
    return [
      workingGlmModel,
      ...DEFAULT_GLM_MODELS.filter((model) => model !== workingGlmModel),
    ];
  }
  return DEFAULT_GLM_MODELS;
}

const SYSTEM_PROMPT = `You help a restaurant menu find real photos of dishes.
For every dish name, return a short generic English search phrase (2 to 5 words) that would find a photo of that exact dish.
Rules:
- Keep the main ingredient and dish type. Example: "Garlic Butter Naan (2 pcs)" -> "Garlic naan". "Chicken 65" -> "Chicken 65". "Cold Coffee Frappe" -> "Frappe coffee".
- Remove brand names, portion sizes, prices and filler words like special, signature or fresh.
- Never swap the main ingredient (do not turn paneer into chicken).
Return JSON only in this exact shape:
{"items":[{"name":"<exact input name>","search":"<short search phrase>"}]}`;

export function parseDishQuerySuggestions(
  raw: string,
  names: string[],
): Map<string, string> {
  const map = new Map<string, string>();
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
  if (!parsed) return map;

  const byName = new Map(names.map((name) => [name.toLowerCase(), name]));
  const accept = (name: unknown, search: unknown) => {
    if (typeof name !== "string" || typeof search !== "string") return;
    const original = byName.get(name.trim().toLowerCase());
    const phrase = search.replace(/\s+/g, " ").trim().slice(0, 80);
    if (original && phrase.length >= 2) map.set(original, phrase);
  };

  const rows: unknown[] = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { items?: unknown }).items)
      ? ((parsed as { items: unknown[] }).items)
      : [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const record = row as Record<string, unknown>;
    accept(record.name, record.search ?? record.query);
  }

  // Also accept a plain { "dish name": "search phrase" } object.
  if (map.size === 0 && parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      accept(key, value);
    }
  }
  return map;
}

async function suggestWithGlm(
  names: string[],
  timeoutMs: number,
): Promise<Map<string, string>> {
  const key = glmApiKey();
  if (!key) return new Map();

  for (const model of glmModelCandidates()) {
    try {
      const response = await fetch(`${glmApiBase()}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          max_tokens: 1200,
          stream: false,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: JSON.stringify({ dishes: names }) },
          ],
        }),
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        console.warn(
          "GLM dish query failed",
          model,
          response.status,
          detail.slice(0, 200),
        );
        if (
          (response.status === 400 || response.status === 404) &&
          !process.env.GLM_MODEL?.trim()
        ) {
          continue;
        }
        return new Map();
      }
      const data = (await response.json().catch(() => null)) as {
        choices?: Array<{ message?: { content?: string } }>;
      } | null;
      const content = data?.choices?.[0]?.message?.content ?? "";
      const map = parseDishQuerySuggestions(content, names);
      if (map.size > 0) {
        workingGlmModel = model;
        return map;
      }
      return new Map();
    } catch (error) {
      console.warn(
        "GLM dish query request failed",
        error instanceof Error ? error.message : error,
      );
      return new Map();
    }
  }
  return new Map();
}

async function suggestWithGemini(
  names: string[],
  timeoutMs: number,
): Promise<Map<string, string>> {
  const key = geminiApiKey();
  if (!key) return new Map();
  const model = process.env.GEMINI_VISION_MODEL?.trim() || "gemini-3.5-flash-lite";
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key,
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `${SYSTEM_PROMPT}\n\nDishes: ${JSON.stringify(names)}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      },
    );
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.warn(
        "Gemini dish query failed",
        response.status,
        detail.slice(0, 200),
      );
      return new Map();
    }
    const data = (await response.json().catch(() => null)) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    } | null;
    const content =
      data?.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? "")
        .join("") ?? "";
    return parseDishQuerySuggestions(content, names);
  } catch (error) {
    console.warn(
      "Gemini dish query request failed",
      error instanceof Error ? error.message : error,
    );
    return new Map();
  }
}

/**
 * Ask GLM (preferred) or Gemini for clean photo search phrases. Always
 * resolves (never throws) and respects a tight timeout.
 */
export async function suggestDishQueries(
  names: string[],
  timeoutMs = 2000,
): Promise<Map<string, string>> {
  const unique = [...new Set(names.map((name) => name.trim()).filter(Boolean))].slice(
    0,
    24,
  );
  if (unique.length === 0) return new Map();
  if (glmApiKey()) return suggestWithGlm(unique, timeoutMs);
  if (geminiApiKey()) return suggestWithGemini(unique, timeoutMs);
  return new Map();
}
