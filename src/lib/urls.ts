/**
 * Normalize an http(s) URL and reject unsafe or malformed schemes.
 * This is the final safety gate used both before saving and before redirecting.
 */
export function normalizeHttpUrl(value: string): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw || raw.length > 2048) return null;

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (!parsed.hostname) return null;
    // Credentials in URLs are a common phishing vector and never needed here.
    if (parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isSafeHttpUrl(value: string): boolean {
  return normalizeHttpUrl(value) !== null;
}
