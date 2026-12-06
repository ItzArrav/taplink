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
import { getRequestBaseUrl } from "@/lib/app-url";

// Prisma needs a real Node process; it cannot boot inside the Edge runtime.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Legacy alphanumeric codes stay supported alongside sequential numeric cards.
const CODE_RE = /^(?:\d{1,12}|[a-z0-9]{6,8})$/;

function baseUrl(request: NextRequest): string {
  return getRequestBaseUrl(request);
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

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await context.params;
  const code = rawCode.toLowerCase();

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

  if (
    card.status !== "active" ||
    !destinationValue ||
    !isSafeHttpUrl(destinationValue)
  ) {
    return unavailable(request, "setup", code);
  }

  const destination = normalizeHttpUrl(destinationValue);
  if (!destination) {
    return unavailable(request, "error", code);
  }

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

  return NextResponse.redirect(destination, {
    status: 302,
    headers: {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
