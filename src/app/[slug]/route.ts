import { after, NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getRequestBaseUrl } from "@/lib/app-url";
import {
  getPublicLink,
  isSubscriptionServiceable,
} from "@/lib/billing/workspace-service";
import { parseDemoConfig } from "@/lib/demo/schema";
import { resolveDemoDestination } from "@/lib/demo/rules";
import { demoPresetForSlug } from "@/lib/demo/presets";
import {
  classifyDevice,
  clientIpFromHeaders,
  countryFromHeaders,
} from "@/lib/device";
import { checkRedirectRateLimit } from "@/lib/rate-limit";
import { normalizeHttpUrl } from "@/lib/urls";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,47}$/;

function baseUrl(request: NextRequest): string {
  return getRequestBaseUrl(request);
}

function redirectTo(
  request: NextRequest,
  path: string,
  reason?: string,
  slug?: string,
) {
  const url = new URL(path, baseUrl(request));
  if (reason) url.searchParams.set("reason", reason);
  if (slug) url.searchParams.set("slug", slug);

  return NextResponse.redirect(url, {
    status: 302,
    headers: {
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug: rawSlug } = await context.params;
  const slug = rawSlug.trim().toLowerCase();

  if (!SLUG_RE.test(slug)) {
    return redirectTo(request, "/unavailable", "unknown");
  }

  const rate = await checkRedirectRateLimit(clientIpFromHeaders(request.headers));
  if (!rate.success) {
    const response = redirectTo(request, "/unavailable", "rate", slug);
    response.headers.set(
      "Retry-After",
      String(rate.retryAfterSeconds ?? 60),
    );
    return response;
  }

  let link: Awaited<ReturnType<typeof getPublicLink>>;
  try {
    link = await getPublicLink(slug);
  } catch (error) {
    console.error("Dynamic link lookup failed", error);
    return redirectTo(request, "/unavailable", "error", slug);
  }

  if (!link) {
    const demoPreset = demoPresetForSlug(slug);
    if (demoPreset) {
      const url = new URL("/demo", baseUrl(request));
      url.searchParams.set("preset", demoPreset);
      return NextResponse.redirect(url, {
        status: 302,
        headers: {
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow",
        },
      });
    }
    return redirectTo(request, "/unavailable", "link", slug);
  }

  if (!link.isActive) {
    return redirectTo(request, "/unavailable", "disabled", slug);
  }

  const status = link.workspace.subscription?.status ?? null;
  if (!isSubscriptionServiceable(status)) {
    // Links and tap events stay intact in Postgres; only the public route is
    // paused until Razorpay reports a successful charge again.
    return redirectTo(request, "/paused", undefined, slug);
  }

  const config = parseDemoConfig(link.rules);
  const resolved = config
    ? resolveDemoDestination(config)
    : { url: link.defaultUrl, label: "Default destination" };

  const destination = normalizeHttpUrl(resolved.url);
  if (!destination) {
    return redirectTo(request, "/unavailable", "setup", slug);
  }

  const userAgent = request.headers.get("user-agent") ?? "";
  const country = countryFromHeaders(request.headers);
  const deviceType = classifyDevice(userAgent);

  try {
    after(async () => {
      try {
        await prisma.$transaction([
          prisma.link.update({
            where: { id: link.id },
            data: {
              tapCount: { increment: 1 },
              lastTapAt: new Date(),
            },
          }),
          prisma.tapEvent.create({
            data: {
              linkId: link.id,
              userAgent: userAgent.slice(0, 512) || null,
              country,
              deviceType,
            },
          }),
        ]);
      } catch (error) {
        console.error("Dynamic link tap logging failed", error);
      }
    });
  } catch (error) {
    console.error("Could not schedule dynamic link tap logging", error);
  }

  return NextResponse.redirect(destination, {
    status: 302,
    headers: {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
