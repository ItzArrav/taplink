import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import {
  createAggregatorOrder,
  getAdapter,
  samplePayload,
} from "@/lib/aggregators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function simulateAuthorized(request: NextRequest) {
  const secret =
    process.env.AGGREGATOR_SIMULATOR_SECRET ??
    process.env.AGGREGATOR_WEBHOOK_SECRET;
  if (secret) {
    return request.headers.get("x-simulator-secret") === secret;
  }
  return process.env.NODE_ENV !== "production";
}

export async function GET(request: NextRequest) {
  const provider = request.nextUrl.searchParams.get("provider") ?? "zomato";
  const adapter = getAdapter(provider);
  if (!adapter) {
    return NextResponse.json(
      { ok: false, error: "unknown_provider" },
      { status: 404 },
    );
  }

  const venue =
    (request.nextUrl.searchParams.get("venueId")
      ? await prisma.venue.findUnique({
          where: { id: request.nextUrl.searchParams.get("venueId")! },
        })
      : null) ?? (await prisma.venue.findFirst({ orderBy: { createdAt: "asc" } }));

  if (!venue) {
    return NextResponse.json(
      { ok: false, error: "no_venue" },
      { status: 404 },
    );
  }

  return NextResponse.json({
    ok: true,
    provider: adapter.provider,
    venue: { id: venue.id, name: venue.name, branchId: venue.branchId },
    samplePayload: samplePayload(adapter.provider, venue.id),
  });
}

export async function POST(request: NextRequest) {
  if (!simulateAuthorized(request)) {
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

  const provider = String(body.provider ?? "zomato").toLowerCase();
  const adapter = getAdapter(provider);
  if (!adapter) {
    return NextResponse.json(
      { ok: false, error: "unknown_provider" },
      { status: 404 },
    );
  }

  const venue = body.venueId
    ? await prisma.venue.findUnique({ where: { id: String(body.venueId) } })
    : await prisma.venue.findFirst({ orderBy: { createdAt: "asc" } });

  if (!venue) {
    return NextResponse.json(
      { ok: false, error: "no_venue" },
      { status: 404 },
    );
  }

  const payload =
    body.payload && typeof body.payload === "object" && !Array.isArray(body.payload)
      ? (body.payload as Record<string, unknown>)
      : samplePayload(adapter.provider, venue.id);

  const parsed = adapter.parse(payload);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, payload },
      { status: 400 },
    );
  }

  const result = await createAggregatorOrder(parsed.order);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error, payload }, {
      status: 400,
    });
  }

  return NextResponse.json({
    ok: true,
    provider: adapter.provider,
    orderId: result.orderId,
    orderNo: result.orderNo,
    total: result.total,
    idempotent: result.idempotent,
    payload,
  });
}
