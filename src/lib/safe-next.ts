/**
 * Only allow same-origin, absolute-path redirects. Prevents open redirects
 * through the `next` query parameter.
 */
export function sanitizeNextPath(
  value: unknown,
  fallback = "/dashboard",
): string {
  if (typeof value !== "string" || !value) return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  if (value.startsWith("/\\")) return fallback;

  try {
    const url = new URL(value, "https://taplink.local");
    if (url.origin !== "https://taplink.local") return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
