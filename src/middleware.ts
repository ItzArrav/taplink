import { NextResponse, type NextRequest } from "next/server";
import { getRequestBaseUrl } from "@/lib/app-url";

const SESSION_COOKIE = "taplink_session";
const NONCE_PATH_PREFIXES = [
  "/dashboard",
  "/venue",
  "/admin",
  "/login",
  "/account",
  "/reseller",
];

function needsNonce(pathname: string) {
  return NONCE_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function createNonce() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function reportOnlyCsp(nonce: string) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://checkout.razorpay.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://images.unsplash.com https://cdn.razorpay.com",
    "font-src 'self' data:",
    "connect-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://lumberjack.razorpay.com",
    "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com",
    "media-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://api.razorpay.com",
    "frame-ancestors 'none'",
  ].join("; ");
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isDashboard = pathname.startsWith("/dashboard");
  const isVenue = pathname.startsWith("/venue");
  const isAccount = pathname.startsWith("/account");
  const isAdminProtected =
    pathname === "/admin" ||
    (pathname.startsWith("/admin/") && !pathname.startsWith("/admin/login"));
  const isProtected =
    isDashboard || isVenue || isAccount || isAdminProtected;

  const wantsNonce = needsNonce(pathname);
  let nonce: string | null = null;
  let requestHeaders: Headers | null = null;
  let cspHeader: string | null = null;

  if (wantsNonce) {
    nonce = createNonce();
    cspHeader = reportOnlyCsp(nonce);
    requestHeaders = new Headers(request.headers);
    // Next.js reads the nonce from the request CSP header and applies it to
    // its own inline scripts. The browser only receives the Report-Only header.
    requestHeaders.set("x-nonce", nonce);
    requestHeaders.set("Content-Security-Policy", cspHeader);
  }

  const withReportOnly = (response: NextResponse) => {
    if (cspHeader) {
      response.headers.set("Content-Security-Policy-Report-Only", cspHeader);
    }
    return response;
  };

  if (!isProtected) {
    return withReportOnly(
      requestHeaders ? NextResponse.next({ request: { headers: requestHeaders } }) : NextResponse.next(),
    );
  }

  const sessionToken = request.cookies.get(SESSION_COOKIE)?.value;
  if (sessionToken) {
    return withReportOnly(
      requestHeaders ? NextResponse.next({ request: { headers: requestHeaders } }) : NextResponse.next(),
    );
  }

  const baseUrl = getRequestBaseUrl(request);
  const loginPath = isAdminProtected ? "/admin/login" : "/login";
  const loginUrl = new URL(loginPath, baseUrl);
  loginUrl.searchParams.set("next", `${pathname}${search}`);

  return NextResponse.redirect(loginUrl);
}

export const config = {
  // /c/* and /dish-photo/* are excluded so the Edge redirect and cached dish
  // images never pay for an auth round-trip.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|c/|dish-photo/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
