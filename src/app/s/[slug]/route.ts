import { after, NextResponse, type NextRequest } from "next/server";
import { getRequestBaseUrl } from "@/lib/app-url";
import {
  recordShortLinkTap,
  resolveShortLink,
  SHORT_LINK_SLUG_RE,
} from "@/lib/short-links";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function baseUrl(request: NextRequest) {
  return getRequestBaseUrl(request);
}

function unavailable(request: NextRequest) {
  return NextResponse.redirect(
    new URL("/unavailable?reason=link", baseUrl(request)),
    {
      status: 302,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    },
  );
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug: rawSlug } = await context.params;
  const slug = rawSlug.trim().toLowerCase();

  if (!SHORT_LINK_SLUG_RE.test(slug)) return unavailable(request);

  const resolved = await resolveShortLink(slug).catch((error) => {
    console.error("Short link resolve failed", error);
    return { kind: "none" as const };
  });

  if (resolved.kind === "none") return unavailable(request);

  try {
    after(async () => {
      await recordShortLinkTap(resolved.id);
    });
  } catch {
    // Logging must never block the redirect.
  }

  const destination =
    resolved.kind === "external"
      ? resolved.url
      : new URL(`/t/${resolved.code}`, baseUrl(request)).toString();

  return NextResponse.redirect(destination, {
    status: 302,
    headers: {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
