export type DeviceType = "mobile" | "tablet" | "desktop" | "bot" | "unknown";

const BOT_RE =
  /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|embedly|quora link preview|pinterest|vkshare|outbrain|w3c_validator|whatsapp|telegram|discord|slack|preview|headlesschrome|phantomjs|lighthouse/i;

const TABLET_RE = /ipad|tablet|playbook|silk|kindle|android(?!.*mobile)/i;
const MOBILE_RE =
  /mobile|iphone|ipod|android|blackberry|iemobile|opera mini|windows phone|webos/i;

export function classifyDevice(userAgent: string | null | undefined): DeviceType {
  if (!userAgent) return "unknown";
  if (BOT_RE.test(userAgent)) return "bot";
  if (TABLET_RE.test(userAgent)) return "tablet";
  if (MOBILE_RE.test(userAgent)) return "mobile";
  return "desktop";
}

export function countryFromHeaders(
  headers: Headers | { get(name: string): string | null },
): string | null {
  const raw =
    headers.get("x-vercel-ip-country") ??
    headers.get("cf-ipcountry") ??
    headers.get("x-country-code");
  if (!raw) return null;
  const country = raw.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(country) ? country : null;
}

export function clientIpFromHeaders(
  headers: Headers | { get(name: string): string | null },
): string {
  const forwarded = headers.get("x-forwarded-for");
  const candidate =
    forwarded?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    "";
  return candidate.slice(0, 64) || "anonymous";
}
