import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { isPushConfigured, getVapidPublicKey } from "@/lib/push";
import { clientIpFromHeaders } from "@/lib/device";
import { checkRateLimit, hashRateLimitKey } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TOKEN_RE = /^[a-f0-9]{32,80}$/;

function noStore(init?: ResponseInit) {
  return {
    ...init,
    headers: { "Cache-Control": "no-store", ...(init?.headers ?? {}) },
  };
}

async function orderForToken(token: string) {
  if (!TOKEN_RE.test(token)) return null;
  return prisma.order.findUnique({
    where: { trackToken: token },
    select: { id: true },
  });
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const order = await orderForToken(token);
  if (!order) {
    return NextResponse.json({ error: "not_found" }, noStore({ status: 404 }));
  }
  return NextResponse.json(
    {
      configured: isPushConfigured(),
      publicKey: getVapidPublicKey(),
    },
    noStore(),
  );
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const order = await orderForToken(token);
  if (!order) {
    return NextResponse.json({ error: "not_found" }, noStore({ status: 404 }));
  }

  const ip = clientIpFromHeaders(request.headers);
  const limit = await checkRateLimit(`push:${hashRateLimitKey(ip)}`, {
    limit: 30,
    windowSeconds: 60,
    prefix: "guest",
  });
  if (!limit.success) {
    return NextResponse.json({ error: "rate_limited" }, noStore({ status: 429 }));
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, noStore({ status: 400 }));
  }

  const subscription = (body as { subscription?: unknown })?.subscription as
    | {
        endpoint?: unknown;
        keys?: { p256dh?: unknown; auth?: unknown };
      }
    | undefined;
  const endpoint =
    typeof subscription?.endpoint === "string"
      ? subscription.endpoint.trim()
      : "";
  const p256dh =
    typeof subscription?.keys?.p256dh === "string"
      ? subscription.keys.p256dh.trim()
      : "";
  const auth =
    typeof subscription?.keys?.auth === "string"
      ? subscription.keys.auth.trim()
      : "";

  if (
    !endpoint.startsWith("https://") ||
    endpoint.length > 2048 ||
    !p256dh ||
    p256dh.length > 512 ||
    !auth ||
    auth.length > 512
  ) {
    return NextResponse.json({ error: "invalid_subscription" }, noStore({ status: 400 }));
  }

  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: {
      orderId: order.id,
      endpoint,
      p256dh,
      auth,
      userAgent: request.headers.get("user-agent")?.slice(0, 512) ?? null,
    },
    update: {
      orderId: order.id,
      p256dh,
      auth,
      userAgent: request.headers.get("user-agent")?.slice(0, 512) ?? null,
    },
  });

  return NextResponse.json({ ok: true }, noStore());
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const order = await orderForToken(token);
  if (!order) {
    return NextResponse.json({ error: "not_found" }, noStore({ status: 404 }));
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, noStore({ status: 400 }));
  }
  const endpoint =
    typeof (body as { endpoint?: unknown })?.endpoint === "string"
      ? (body as { endpoint: string }).endpoint.trim()
      : "";
  if (!endpoint) {
    return NextResponse.json({ error: "invalid_endpoint" }, noStore({ status: 400 }));
  }

  await prisma.pushSubscription.deleteMany({
    where: { endpoint, orderId: order.id },
  });
  return NextResponse.json({ ok: true }, noStore());
}
