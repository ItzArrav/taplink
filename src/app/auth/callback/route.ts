import { NextResponse, type NextRequest } from "next/server";
import { consumeMagicLink } from "@/lib/auth";
import { getRequestBaseUrl } from "@/lib/app-url";
import { sanitizeNextPath } from "@/lib/safe-next";
import { secureCookies } from "@/lib/cookie-security";
import {
  createPending2faToken,
  PENDING_2FA_COOKIE,
  PENDING_2FA_TTL_SECONDS,
} from "@/lib/two-factor";
import { isAdminOtpConfigured, issueAdminEmailOtp } from "@/lib/admin-otp";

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

  if (user.role === "superadmin") {
    if (!isAdminOtpConfigured()) {
      const failure = new URL(loginPath, baseUrl);
      failure.searchParams.set(
        "error",
        "Admin verification is not configured for this deployment.",
      );
      return NextResponse.redirect(failure);
    }

    const pendingToken = createPending2faToken(user.id, next);
    if (!pendingToken) {
      const failure = new URL(loginPath, baseUrl);
      failure.searchParams.set(
        "error",
        "Admin verification is not configured for this deployment.",
      );
      return NextResponse.redirect(failure);
    }

    const delivery = await issueAdminEmailOtp(user.id);
    if (!delivery.delivered) {
      console.error("Admin verification code could not be sent", {
        userId: user.id,
        provider: delivery.provider,
        error: delivery.error,
      });
    }

    const response = NextResponse.redirect(
      new URL(
        delivery.delivered ? "/login/2fa?sent=1" : "/login/2fa?error=send-failed",
        baseUrl,
      ),
      { status: 302, headers: { "Cache-Control": "no-store" } },
    );
    response.cookies.set(PENDING_2FA_COOKIE, pendingToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: await secureCookies(request),
      path: "/",
      maxAge: PENDING_2FA_TTL_SECONDS,
    });
    return response;
  }

  return NextResponse.redirect(new URL(next, baseUrl));
}
