import { NextResponse, type NextRequest } from "next/server";
import { consumeMagicLink } from "@/lib/auth";
import { getRequestBaseUrl } from "@/lib/app-url";
import { sanitizeNextPath } from "@/lib/safe-next";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const token = searchParams.get("token");
  const next = sanitizeNextPath(searchParams.get("next"), "/dashboard");
  const loginPath = next.startsWith("/admin") ? "/admin/login" : "/login";
  const baseUrl = getRequestBaseUrl(request);

  if (!token) {
    return NextResponse.redirect(
      new URL(
        `${loginPath}?error=missing-code&next=${encodeURIComponent(next)}`,
        baseUrl,
      ),
    );
  }

  const user = await consumeMagicLink(token);

  if (!user) {
    const failure = new URL(loginPath, baseUrl);
    failure.searchParams.set("error", "This sign-in link is invalid or has expired.");
    failure.searchParams.set("next", next);
    return NextResponse.redirect(failure);
  }

  return NextResponse.redirect(new URL(next, baseUrl));
}
