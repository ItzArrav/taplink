import "server-only";

import { headers } from "next/headers";

function isLocalHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "::1"
  );
}

/**
 * Cookies can only be marked `Secure` when the browser is actually talking to
 * us over HTTPS. Prefer the real request protocol (including reverse-proxy
 * headers) so the same build works via https://taplink-demo.duckdns.org and
 * http://127.0.0.1:3001. The configured app URL is only a fallback.
 */
export async function secureCookies(request?: Request): Promise<boolean> {
  const headerStore = request?.headers ?? (await headers());

  const forwardedProto = headerStore
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (forwardedProto === "https") return true;
  if (forwardedProto === "http") return false;

  const host = (headerStore.get("x-forwarded-host") ?? headerStore.get("host"))
    ?.split(",")[0]
    ?.trim();
  if (host) {
    const hostname = host.replace(/:\d+$/, "");
    if (isLocalHostname(hostname)) return false;
  }

  if (request) {
    return new URL(request.url).protocol === "https:";
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (appUrl?.startsWith("https://")) return true;
  if (appUrl?.startsWith("http://")) return false;

  return process.env.NODE_ENV === "production";
}
