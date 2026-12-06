import { headers } from "next/headers";

function isLocalHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "::1"
  );
}

function firstHeaderValue(value: string | null): string | null {
  return value?.split(",")[0]?.trim() || null;
}

function localRequestOrigin(request: Request): string | null {
  const host = firstHeaderValue(
    request.headers.get("x-forwarded-host") ?? request.headers.get("host"),
  );
  if (!host) return null;

  const hostname = host.replace(/:\d+$/, "");
  if (!isLocalHostname(hostname)) return null;

  const forwardedProto = firstHeaderValue(
    request.headers.get("x-forwarded-proto"),
  )?.toLowerCase();
  const proto =
    forwardedProto === "https" || forwardedProto === "http"
      ? forwardedProto
      : new URL(request.url).protocol.replace(":", "");

  return `${proto}://${host}`.replace(/\/+$/, "");
}

/** Base URL without a trailing slash. Uses the configured env, then headers. */
export async function getBaseUrl(): Promise<string> {
  const headerStore = await headers();
  const host = firstHeaderValue(
    headerStore.get("x-forwarded-host") ?? headerStore.get("host"),
  );
  const forwardedProto = firstHeaderValue(
    headerStore.get("x-forwarded-proto"),
  )?.toLowerCase();

  if (host) {
    const hostname = host.replace(/:\d+$/, "");
    if (isLocalHostname(hostname)) {
      const proto =
        forwardedProto === "https" || forwardedProto === "http"
          ? forwardedProto
          : "http";
      return `${proto}://${host}`.replace(/\/+$/, "");
    }
  }

  const configured = getConfiguredBaseUrl();
  if (configured) return configured;

  if (!host) return "http://localhost:3001";

  const proto =
    forwardedProto === "https" || forwardedProto === "http"
      ? forwardedProto
      : "https";
  return `${proto}://${host}`.replace(/\/+$/, "");
}

/**
 * Resolve the base URL for a concrete request (used by middleware and route
 * handlers). Local requests stay local even when NEXT_PUBLIC_APP_URL points at
 * the public DuckDNS hostname; public requests use the configured URL.
 */
export function getRequestBaseUrl(request: Request): string {
  return (
    localRequestOrigin(request) ??
    getConfiguredBaseUrl() ??
    new URL(request.url).origin
  ).replace(/\/+$/, "");
}

export function getConfiguredBaseUrl(): string | null {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!configured) return null;
  const withProtocol = /^https?:\/\//i.test(configured)
    ? configured
    : `https://${configured}`;
  return withProtocol.replace(/\/+$/, "");
}

export function buildShortUrl(baseUrl: string, code: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/c/${code}`;
}
