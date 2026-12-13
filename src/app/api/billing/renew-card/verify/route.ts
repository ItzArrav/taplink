import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  CARD_RENEWAL_PRICE_INR,
  nextRenewalDate,
} from "@/lib/billing/card-license";
import {
  createRazorpayClient,
  getRazorpayKeySecret,
  isRazorpayConfigured,
} from "@/lib/billing/razorpay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function safeEqual(expected: string, received: string): boolean {
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(received, "utf8");
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { message: "Renewal payments are not enabled yet." },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    code?: unknown;
    razorpay_order_id?: unknown;
    razorpay_payment_id?: unknown;
    razorpay_signature?: unknown;
  } | null;

  const code =
    typeof body?.code === "string" ? body.code.trim().toLowerCase() : "";
  const orderId =
    typeof body?.razorpay_order_id === "string"
      ? body.razorpay_order_id
      : "";
  const paymentId =
    typeof body?.razorpay_payment_id === "string"
      ? body.razorpay_payment_id
      : "";
  const signature =
    typeof body?.razorpay_signature === "string"
      ? body.razorpay_signature
      : "";

  if (!code || !orderId || !paymentId || !signature) {
    return NextResponse.json(
      { message: "The payment details are incomplete." },
      { status: 400 },
    );
  }

  const secret = getRazorpayKeySecret();
  if (!secret) {
    return NextResponse.json(
      { message: "Renewal payments are not enabled yet." },
      { status: 503 },
    );
  }

  const expected = createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`, "utf8")
    .digest("hex");

  if (!safeEqual(expected, signature)) {
    return NextResponse.json(
      { message: "The payment signature did not match." },
      { status: 400 },
    );
  }

  try {
    const client = createRazorpayClient();
    const order = await client.orders.fetch(orderId);
    const notes = (order.notes ?? {}) as Record<string, string>;
    const cardId = typeof notes.card_id === "string" ? notes.card_id : "";

    if (!cardId || Number(order.amount) < CARD_RENEWAL_PRICE_INR * 100) {
      return NextResponse.json(
        { message: "This payment is not a card renewal." },
        { status: 400 },
      );
    }

    const card = await prisma.card.findUnique({
      where: { id: cardId },
      select: { id: true, code: true, renewsAt: true },
    });

    if (!card || card.code !== code) {
      return NextResponse.json(
        { message: "This payment does not match the card." },
        { status: 400 },
      );
    }

    const next = nextRenewalDate(card.renewsAt, new Date());

    try {
      await prisma.$transaction(async (tx) => {
        await tx.billingEvent.create({
          data: {
            id: `card_renewal:${orderId}`,
            eventType: "card_renewal",
            payload: { orderId, paymentId, code },
          },
        });
        await tx.card.update({
          where: { id: card.id },
          data: { licenseStatus: "active", renewsAt: next },
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        const fresh = await prisma.card.findUnique({
          where: { id: card.id },
          select: { renewsAt: true },
        });
        return NextResponse.json({
          ok: true,
          alreadyProcessed: true,
          renewsAt: fresh?.renewsAt?.toISOString() ?? null,
        });
      }
      throw error;
    }

    return NextResponse.json({ ok: true, renewsAt: next.toISOString() });
  } catch (error) {
    console.error("Card renewal verification failed", error);
    return NextResponse.json(
      { message: "We couldn't confirm the renewal. Please contact support." },
      { status: 502 },
    );
  }
}
