import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  CARD_RENEWAL_PRICE_INR,
} from "@/lib/billing/card-license";
import {
  createRazorpayClient,
  getRazorpayKeyId,
  isRazorpayConfigured,
} from "@/lib/billing/razorpay";
import { clientIpFromHeaders } from "@/lib/device";
import { checkPublicWriteLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CODE_RE = /^(?:\d{1,12}|[a-z0-9]{6,8})$/;

export async function POST(request: Request) {
  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { message: "Renewal payments are not enabled yet." },
      { status: 503 },
    );
  }

  const ip = clientIpFromHeaders(request.headers);
  const limit = await checkPublicWriteLimit("renew", ip, 10, 600);
  if (!limit.success) {
    return NextResponse.json(
      { message: "Too many renewal attempts. Please try again later." },
      { status: 429 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    code?: unknown;
  } | null;
  const code =
    typeof body?.code === "string" ? body.code.trim().toLowerCase() : "";

  if (!CODE_RE.test(code)) {
    return NextResponse.json({ message: "Unknown card." }, { status: 400 });
  }

  const card = await prisma.card.findUnique({
    where: { code },
    select: { id: true, ownerId: true, label: true },
  });

  if (!card || !card.ownerId) {
    return NextResponse.json({ message: "Unknown card." }, { status: 404 });
  }

  try {
    const client = createRazorpayClient();
    const order = await client.orders.create({
      amount: CARD_RENEWAL_PRICE_INR * 100,
      currency: "INR",
      receipt: `renew_${card.id.slice(0, 8)}_${Date.now()}`,
      notes: { card_id: card.id, code },
    });

    return NextResponse.json({
      orderId: order.id,
      keyId: getRazorpayKeyId(),
      amount: order.amount,
      currency: order.currency,
      label: card.label,
    });
  } catch (error) {
    console.error("Could not create a card renewal order", error);
    return NextResponse.json(
      { message: "We couldn't start the renewal payment. Please try again." },
      { status: 502 },
    );
  }
}
