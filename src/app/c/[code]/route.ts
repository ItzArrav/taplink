import { after, NextResponse, type NextRequest } from "next/server";
import { recordScan, resolveCard } from "@/lib/card-service";
import {
  classifyDevice,
  clientIpFromHeaders,
  countryFromHeaders,
} from "@/lib/device";
import { isSafeHttpUrl, normalizeHttpUrl } from "@/lib/urls";
import { resolveGoogleReviewDestination } from "@/lib/links";
import { checkRedirectRateLimit } from "@/lib/rate-limit";
import { cardLicenseState } from "@/lib/billing/card-license";
import { isBlockedDestination } from "@/lib/link-safety";
import { demoPresetForCardCode } from "@/lib/demo/presets";
import { getRequestBaseUrl } from "@/lib/app-url";

// Prisma needs a real Node process; it cannot boot inside the Edge runtime.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Legacy alphanumeric codes stay supported alongside sequential numeric cards
// and prefixed dynamic-QR codes (w1, gr1, c1, vc1, sl1, bio1).
const CODE_RE = /^(?:\d{1,12}|[a-z0-9]{6,8}|(?:w|gr|c|vc|sl|bio)\d{1,6})$/;

// Three taps of the same physical card within this window open the protected
// card editor instead of following the destination.
const TAP_COOKIE_MAX_AGE = 20;
const EDITOR_TAP_COUNT = 3;

function baseUrl(request: NextRequest): string {
  return getRequestBaseUrl(request);
}

function tapCookieName(code: string): string {
  return `tl_tap_${code}`;
}

/**
 * App Router route handlers cannot rewrite to a page, so non-redirect states
 * take one extra hop to the branded claim/unavailable pages. The hot path —
 * an active card with a valid destination — is still a direct 302.
 */
function unavailable(
  request: NextRequest,
  reason: string,
  code?: string,
  headers?: Record<string, string>,
) {
  const url = new URL("/unavailable", baseUrl(request));
  url.searchParams.set("reason", reason);
  if (code) url.searchParams.set("code", code);

  return NextResponse.redirect(url, {
    status: 302,
    headers: {
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      ...headers,
    },
  });
}

function scheduleScan(request: NextRequest, code: string) {
  const userAgent = request.headers.get("user-agent") ?? "";
  const country = countryFromHeaders(request.headers);
  const device = classifyDevice(userAgent);

  // Logging happens after the response. It never delays the 302, and any
  // logging failure is swallowed so a scan always completes.
  try {
    after(async () => {
      try {
        await recordScan({
          code,
          userAgent: userAgent.slice(0, 512) || null,
          country,
          deviceType: device,
        });
      } catch (logError) {
        console.error("Scan logging exception", logError);
      }
    });
  } catch (afterError) {
    console.error("Could not schedule scan logging", afterError);
  }
}

function redirectWithTap(
  destination: URL,
  cookieName: string,
  tapCount: number,
  extraHeaders?: Record<string, string>,
) {
  const response = NextResponse.redirect(destination, {
    status: 302,
    headers: {
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });

  response.cookies.set(cookieName, String(tapCount), {
    httpOnly: true,
    sameSite: "lax",
    maxAge: TAP_COOKIE_MAX_AGE,
    path: "/",
  });

  return response;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await context.params;
  const code = rawCode.toLowerCase();

  // Homepage and login demo cards (/c/lumen) resolve to the live demo page.
  const demoPreset = demoPresetForCardCode(code);
  if (demoPreset) {
    const url = new URL("/demo", baseUrl(request));
    url.searchParams.set("preset", demoPreset);
    return NextResponse.redirect(url, {
      status: 302,
      headers: { "Cache-Control": "no-store" },
    });
  }

  if (!CODE_RE.test(code)) {
    return unavailable(request, "unknown", rawCode);
  }

  const ip = clientIpFromHeaders(request.headers);
  const rate = await checkRedirectRateLimit(ip);
  if (!rate.success) {
    return unavailable(request, "rate", code, {
      "Retry-After": String(rate.retryAfterSeconds ?? 60),
    });
  }

  let card: Awaited<ReturnType<typeof resolveCard>>;
  try {
    card = await resolveCard(code);
  } catch (error) {
    console.error("Card lookup failed", error);
    return unavailable(request, "error", code);
  }

  if (!card) {
    return unavailable(request, "unknown", code);
  }

  if (card.status === "unassigned") {
    return NextResponse.redirect(new URL(`/claim/${code}`, baseUrl(request)), {
      status: 302,
      headers: { "Cache-Control": "no-store" },
    });
  }

  if (card.status === "disabled") {
    return unavailable(request, "disabled", code);
  }

  const cookieName = tapCookieName(code);
  const tapCount = Number(request.cookies.get(cookieName)?.value ?? 0) + 1;

  if (tapCount >= EDITOR_TAP_COUNT && (card.ownerId || card.editPin)) {
    const response = NextResponse.redirect(
      new URL(`/c/${code}/edit`, baseUrl(request)),
      {
        status: 302,
        headers: {
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow",
        },
      },
    );
    response.cookies.set(cookieName, "", { path: "/", maxAge: 0 });
    return response;
  }

  // Expired card licenses fall through to a renewal page after the grace
  // period. The owner can still triple-tap into the editor above.
  if (card.ownerId && cardLicenseState(card.renewsAt) === "expired") {
    return redirectWithTap(
      new URL(`/renew/${code}`, baseUrl(request)),
      cookieName,
      tapCount,
      { "X-Robots-Tag": "noindex, nofollow" },
    );
  }

  // vCard and social-hub cards are rendered by TapLink itself.
  if (card.linkType === "vcard" || card.linkType === "hub") {
    scheduleScan(request, code);
    const path = card.linkType === "vcard" ? `/v/${code}` : `/h/${code}`;
    return redirectWithTap(new URL(path, baseUrl(request)), cookieName, tapCount);
  }

  let destinationValue = card.destinationUrl;
  if (card.linkType === "google_review" && destinationValue) {
    // Backward compatibility for cards saved before direct URLs were allowed
    // or before Place IDs were normalized at save time.
    try {
      destinationValue = resolveGoogleReviewDestination(destinationValue);
    } catch {
      destinationValue = null;
    }
  }

  if (card.status !== "active") {
    return unavailable(request, "setup", code);
  }

  // A dynamic QR card without a destination yet: let its holder set one with
  // the printed PIN instead of showing a dead end.
  if (!card.destinationUrl && !card.ownerId && card.editPin) {
    return redirectWithTap(
      new URL(`/c/${code}/edit`, baseUrl(request)),
      cookieName,
      tapCount,
      { "X-Robots-Tag": "noindex, nofollow" },
    );
  }

  // Contact-category dynamic QRs can dial a phone number directly.
  if (
    card.qrCategory === "contact" &&
    destinationValue &&
    /^tel:\+?[0-9]{7,15}$/.test(destinationValue)
  ) {
    scheduleScan(request, code);
    const response = NextResponse.redirect(destinationValue, {
      status: 302,
      headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
    response.cookies.set(cookieName, "", { path: "/", maxAge: 0 });
    return response;
  }

  if (!destinationValue || !isSafeHttpUrl(destinationValue)) {
    return unavailable(request, "setup", code);
  }

  const destination = normalizeHttpUrl(destinationValue);
  if (!destination) {
    return unavailable(request, "error", code);
  }

  if (isBlockedDestination(destination)) {
    return unavailable(request, "blocked", code);
  }

  scheduleScan(request, code);

  return redirectWithTap(new URL(destination), cookieName, tapCount, {
    "Referrer-Policy": "no-referrer",
  });
}
