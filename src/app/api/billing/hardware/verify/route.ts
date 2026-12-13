import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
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
      { message: "Online payments are not enabled yet." },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    orderNo?: unknown;
    razorpay_order_id?: unknown;
    razorpay_payment_id?: unknown;
    razorpay_signature?: unknown;
  } | null;

  const orderNo = Number(body?.orderNo);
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

  if (
    !Number.isInteger(orderNo) ||
    orderNo <= 0 ||
    !orderId ||
    !paymentId ||
    !signature
  ) {
    return NextResponse.json(
      { message: "The payment details are incomplete." },
      { status: 400 },
    );
  }

  const secret = getRazorpayKeySecret();
  if (!secret) {
    return NextResponse.json(
      { message: "Online payments are not enabled yet." },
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
    const razorpayOrder = await client.orders.fetch(orderId);
    const notes = (razorpayOrder.notes ?? {}) as Record<string, string>;
    const hardwareOrderId =
      typeof notes.hardware_order_id === "string"
        ? notes.hardware_order_id
        : "";

    const order = await prisma.hardwareOrder.findUnique({
      where: { orderNo },
      select: { id: true, total: true, paymentStatus: true },
    });

    if (!order || order.id !== hardwareOrderId) {
      return NextResponse.json(
        { message: "This payment does not match the order." },
        { status: 400 },
      );
    }

    if (Number(razorpayOrder.amount) < Math.round(Number(order.total) * 100)) {
      return NextResponse.json(
        { message: "The paid amount is lower than the order total." },
        { status: 400 },
      );
    }

    if (order.paymentStatus === "paid") {
      return NextResponse.json({ ok: true, alreadyProcessed: true });
    }

    try {
      await prisma.$transaction(async (tx) => {
        await tx.billingEvent.create({
          data: {
            id: `hardware_payment:${paymentId}`,
            eventType: "hardware_payment",
            payload: { orderNo, orderId, paymentId },
          },
        });
        await tx.hardwareOrder.update({
          where: { id: order.id },
          data: {
            paymentStatus: "paid",
            razorpayPaymentId: paymentId,
          },
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return NextResponse.json({ ok: true, alreadyProcessed: true });
      }
      throw error;
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Hardware payment verification failed", error);
    return NextResponse.json(
      { message: "We couldn't confirm the payment. Please contact support." },
      { status: 502 },
    );
  }
}
