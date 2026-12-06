import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import {
  buildMenuFeed,
  getAdapter,
  publishMenuAvailability,
  updateMenuAvailabilityFromFeed,
} from "@/lib/aggregators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(request: NextRequest) {
  const token = process.env.AGGREGATOR_MENU_TOKEN;
  if (!token) return process.env.NODE_ENV !== "production";
  return (
    request.headers.get("x-aggregator-token") === token ||
    request.headers.get("authorization") === `Bearer ${token}`
  );
}

async function resolveVenueId(request: NextRequest) {
  const fromQuery = request.nextUrl.searchParams.get("venueId");
  if (fromQuery) return fromQuery;
  const venue = await prisma.venue.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  return venue?.id ?? null;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> },
) {
  const { provider } = await context.params;
  if (!getAdapter(provider)) {
    return NextResponse.json(
      { ok: false, error: "unknown_provider" },
      { status: 404 },
    );
  }
  if (!authorized(request)) {
    return NextResponse.json(
      { ok: false, error: "not_authorized" },
      { status: 401 },
    );
  }

  const venueId = await resolveVenueId(request);
  if (!venueId) {
    return NextResponse.json({ ok: false, error: "no_venue" }, { status: 404 });
  }

  const feed = await buildMenuFeed(venueId);
  if (!feed) {
    return NextResponse.json({ ok: false, error: "no_venue" }, { status: 404 });
  }

  return NextResponse.json(
    { ok: true, provider, feed },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> },
) {
  const { provider } = await context.params;
  if (!getAdapter(provider)) {
    return NextResponse.json(
      { ok: false, error: "unknown_provider" },
      { status: 404 },
    );
  }
  if (!authorized(request)) {
    return NextResponse.json(
      { ok: false, error: "not_authorized" },
      { status: 401 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_json" },
      { status: 400 },
    );
  }

  const venueId = String(body.venueId ?? (await resolveVenueId(request)) ?? "");
  const items = Array.isArray(body.items) ? body.items : [];
  if (!venueId || items.length === 0) {
    return NextResponse.json(
      { ok: false, error: "missing_items" },
      { status: 400 },
    );
  }

  const result = await updateMenuAvailabilityFromFeed({
    venueId,
    items: items
      .filter((entry): entry is Record<string, unknown> =>
        Boolean(entry && typeof entry === "object" && !Array.isArray(entry)),
      )
      .map((entry) => ({
        id: typeof entry.id === "string" ? entry.id : undefined,
        name: typeof entry.name === "string" ? entry.name : undefined,
        available:
          typeof entry.available === "boolean" ? entry.available : undefined,
      })),
  });

  await publishMenuAvailability(venueId).catch((error) => {
    console.error("Menu fan-out failed", error);
  });

  return NextResponse.json({ ok: true, provider, updated: result.updated });
}
