import { NextResponse, type NextRequest } from "next/server";
import { getRequestBaseUrl } from "@/lib/app-url";

const SESSION_COOKIE = "taplink_session";

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isDashboard = pathname.startsWith("/dashboard");
  const isVenue = pathname.startsWith("/venue");
  const isAccount = pathname.startsWith("/account");
  const isAdminProtected =
    pathname === "/admin" ||
    (pathname.startsWith("/admin/") && !pathname.startsWith("/admin/login"));

  if (!isDashboard && !isVenue && !isAccount && !isAdminProtected) {
    return NextResponse.next();
  }

  const sessionToken = request.cookies.get(SESSION_COOKIE)?.value;
  if (sessionToken) {
    return NextResponse.next();
  }

  const baseUrl = getRequestBaseUrl(request);
  const loginPath = isAdminProtected ? "/admin/login" : "/login";
  const loginUrl = new URL(loginPath, baseUrl);
  loginUrl.searchParams.set("next", `${pathname}${search}`);

  return NextResponse.redirect(loginUrl);
}

export const config = {
  // /c/* is excluded so the Edge redirect never pays for an auth round-trip.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|c/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
