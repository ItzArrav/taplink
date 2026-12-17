import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { getRequestBaseUrl } from "@/lib/app-url";
import { secureCookies } from "@/lib/cookie-security";
import {
  createPending2faToken,
  PENDING_2FA_COOKIE,
  PENDING_2FA_TTL_SECONDS,
} from "@/lib/two-factor";
import { isAdminOtpConfigured, issueAdminEmailOtp } from "@/lib/admin-otp";
import {
  decodeGoogleOAuthCookie,
  exchangeGoogleCode,
  GOOGLE_OAUTH_COOKIE,
  isGoogleAuthConfigured,
  safeEqualState,
  verifyGoogleIdToken,
} from "@/lib/google-auth";

export const dynamic = "force-dynamic";

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/auth/google",
    maxAge,
  };
}

export async function GET(request: NextRequest) {
  const baseUrl = getRequestBaseUrl(request);
  const secure = await secureCookies(request);

  const redirectWithClearedCookie = (url: URL) => {
    const response = NextResponse.redirect(url, {
      status: 302,
      headers: { "Cache-Control": "no-store" },
    });
    response.cookies.set(GOOGLE_OAUTH_COOKIE, "", {
      ...cookieOptions(0),
      secure,
    });
    return response;
  };

  const failure = (message: string, next: string) => {
    const loginPath = next.startsWith("/admin") ? "/admin/login" : "/login";
    const url = new URL(loginPath, baseUrl);
    url.searchParams.set("error", message);
    url.searchParams.set("next", next);
    return redirectWithClearedCookie(url);
  };

  const oauth = decodeGoogleOAuthCookie(
    request.cookies.get(GOOGLE_OAUTH_COOKIE)?.value,
  );
  if (!oauth) {
    return failure(
      "Google sign-in expired or could not be verified. Please try again.",
      "/dashboard",
    );
  }
  const next = oauth.next;

  const googleError = request.nextUrl.searchParams.get("error");
  if (googleError) {
    return failure(
      googleError === "access_denied"
        ? "Google sign-in was cancelled."
        : "Google sign-in failed. Please try again.",
      next,
    );
  }

  const state = request.nextUrl.searchParams.get("state");
  const code = request.nextUrl.searchParams.get("code");
  if (!state || !code || !safeEqualState(state, oauth.state)) {
    return failure(
      "Google sign-in could not be verified. Please try again.",
      next,
    );
  }

  if (!isGoogleAuthConfigured()) {
    return failure("Google sign-in is not configured on this deployment.", next);
  }

  try {
    const redirectUri = new URL("/auth/google/callback", baseUrl).toString();
    const tokens = await exchangeGoogleCode({
      code,
      redirectUri,
      codeVerifier: oauth.codeVerifier,
    });
    const identity = await verifyGoogleIdToken(tokens.idToken, oauth.nonce);

    let user = await prisma.user.findUnique({
      where: { email: identity.email },
      select: { id: true, role: true, deletedAt: true },
    });

    if (user?.deletedAt) {
      return failure("This account has been deleted.", next);
    }

    if (!user) {
      user = await prisma.user.create({
        data: { email: identity.email, role: "owner" },
        select: { id: true, role: true, deletedAt: true },
      });
    }

    if (user.role === "superadmin") {
      if (!isAdminOtpConfigured()) {
        return failure(
          "Admin verification is not configured for this deployment.",
          next,
        );
      }
      const pendingToken = createPending2faToken(user.id, next);
      if (!pendingToken) {
        return failure(
          "Admin verification is not configured for this deployment.",
          next,
        );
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
        secure,
        path: "/",
        maxAge: PENDING_2FA_TTL_SECONDS,
      });
      response.cookies.set(GOOGLE_OAUTH_COOKIE, "", {
        ...cookieOptions(0),
        secure,
      });
      return response;
    }

    await createSession(user.id);
    return redirectWithClearedCookie(new URL(next, baseUrl));
  } catch (error) {
    console.error("Google sign-in failed", error);
    return failure("Google sign-in failed. Please try again.", next);
  }
}
