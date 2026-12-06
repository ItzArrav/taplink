import { NextResponse, type NextRequest } from "next/server";
import {
  createAggregatorOrder,
  getAdapter,
} from "@/lib/aggregators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ provider: string }> },
) {
  const { provider } = await context.params;
  const adapter = getAdapter(provider);
  if (!adapter) return json({ ok: false, error: "unknown_provider" }, 404);
  return json({ ok: true, provider: adapter.provider, ready: true });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> },
) {
  const { provider } = await context.params;
  const adapter = getAdapter(provider);
  if (!adapter) return json({ ok: false, error: "unknown_provider" }, 404);

  const rawBody = await request.text();
  if (!rawBody || rawBody.length > 1_000_000) {
    return json({ ok: false, error: "invalid_body" }, 400);
  }

  if (!adapter.verifySignature(rawBody, request.headers)) {
    return json({ ok: false, error: "invalid_signature" }, 401);
  }

  let payload: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return json({ ok: false, error: "invalid_payload" }, 400);
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }

  const parsed = adapter.parse(payload);
  if (!parsed.ok) {
    return json({ ok: false, error: parsed.error }, 400);
  }

  const result = await createAggregatorOrder(parsed.order);
  if (!result.ok) {
    const status =
      result.error === "venue_not_found" || result.error === "branch_mismatch"
        ? 404
        : result.error === "duplicate_without_order"
          ? 409
          : 500;
    return json({ ok: false, error: result.error }, status);
  }

  return json({
    ok: true,
    provider: adapter.provider,
    orderId: result.orderId,
    orderNo: result.orderNo,
    total: result.total,
    idempotent: result.idempotent,
  });
}
