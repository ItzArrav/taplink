import { NextResponse, type NextRequest } from "next/server";
import { getRequestBaseUrl } from "@/lib/app-url";
import { sanitizeNextPath } from "@/lib/safe-next";
import { secureCookies } from "@/lib/cookie-security";
import {
  buildGoogleAuthUrl,
  createGoogleOAuthRequest,
  encodeGoogleOAuthCookie,
  GOOGLE_OAUTH_COOKIE,
  GOOGLE_OAUTH_TTL_SECONDS,
  isGoogleAuthConfigured,
} from "@/lib/google-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const baseUrl = getRequestBaseUrl(request);
  const next = sanitizeNextPath(
    request.nextUrl.searchParams.get("next"),
    "/dashboard",
  );
  const loginPath = next.startsWith("/admin") ? "/admin/login" : "/login";

  if (!isGoogleAuthConfigured()) {
    const failure = new URL(loginPath, baseUrl);
    failure.searchParams.set("error", "Google sign-in is not configured on this deployment.");
    failure.searchParams.set("next", next);
    return NextResponse.redirect(failure);
  }

  const redirectUri = new URL("/auth/google/callback", baseUrl).toString();
  const oauth = createGoogleOAuthRequest();
  const authUrl = buildGoogleAuthUrl({
    redirectUri,
    state: oauth.state,
    codeChallenge: oauth.codeChallenge,
    nonce: oauth.nonce,
  });

  const response = NextResponse.redirect(authUrl, {
    status: 302,
    headers: { "Cache-Control": "no-store" },
  });
  response.cookies.set(
    GOOGLE_OAUTH_COOKIE,
    encodeGoogleOAuthCookie({
      state: oauth.state,
      codeVerifier: oauth.codeVerifier,
      nonce: oauth.nonce,
      next,
    }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: await secureCookies(request),
      path: "/auth/google",
      maxAge: GOOGLE_OAUTH_TTL_SECONDS,
    },
  );
  return response;
}
