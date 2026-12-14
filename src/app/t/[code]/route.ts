import { NextResponse, type NextRequest } from "next/server";
import { startGuestSession } from "@/lib/dine-service";
import { getRequestBaseUrl } from "@/lib/app-url";
import { clientIpFromHeaders } from "@/lib/device";
import { checkRateLimit, hashRateLimitKey } from "@/lib/rate-limit";
import {
  GUEST_COOKIE,
  GUEST_COOKIE_MAX_AGE,
} from "@/lib/guest-session";
import { secureCookies } from "@/lib/cookie-security";

// Prisma needs a real Node process; it cannot boot inside the Edge runtime.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CODE_RE = /^[a-z0-9]{4,12}$/;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await context.params;
  const code = rawCode.toLowerCase();
  const baseUrl = getRequestBaseUrl(request);

  if (!CODE_RE.test(code)) {
    return NextResponse.redirect(
      new URL("/unavailable?reason=table", baseUrl),
      { status: 302 },
    );
  }

  const ip = clientIpFromHeaders(request.headers);
  const rate = await checkRateLimit(
    `table-start:${hashRateLimitKey(ip)}`,
    { limit: 30, windowSeconds: 60, prefix: "guest" },
  );
  if (!rate.success) {
    return NextResponse.redirect(
      new URL("/unavailable?reason=rate", baseUrl),
      {
        status: 302,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  let session: Awaited<ReturnType<typeof startGuestSession>>;
  const existingToken = request.cookies.get(GUEST_COOKIE)?.value ?? null;
  try {
    session = await startGuestSession(code, existingToken);
  } catch (error) {
    console.error("Could not start guest session", error);
    session = null;
  }

  if (!session?.token) {
    return NextResponse.redirect(
      new URL(`/unavailable?reason=table&code=${encodeURIComponent(code)}`, baseUrl),
      { status: 302 },
    );
  }

  const response = NextResponse.redirect(new URL("/menu", baseUrl), {
    status: 302,
    headers: { "Cache-Control": "no-store" },
  });

  if (!session.reused) {
    response.cookies.set(GUEST_COOKIE, session.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: await secureCookies(request),
      path: "/",
      maxAge: GUEST_COOKIE_MAX_AGE,
    });
  }

  return response;
}
