import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  createRazorpayClient,
  getRazorpayKeyId,
  isRazorpayConfigured,
} from "@/lib/billing/razorpay";
import { clientIpFromHeaders } from "@/lib/device";
import { checkPublicWriteLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { message: "Online payments are not enabled yet." },
      { status: 503 },
    );
  }

  const ip = clientIpFromHeaders(request.headers);
  const limit = await checkPublicWriteLimit("hardware-pay", ip, 10, 600);
  if (!limit.success) {
    return NextResponse.json(
      { message: "Too many payment attempts. Please try again later." },
      { status: 429 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    orderNo?: unknown;
  } | null;
  const orderNo = Number(body?.orderNo);
  if (!Number.isInteger(orderNo) || orderNo <= 0) {
    return NextResponse.json({ message: "Unknown order." }, { status: 400 });
  }

  const order = await prisma.hardwareOrder.findUnique({
    where: { orderNo },
    select: {
      id: true,
      orderNo: true,
      total: true,
      paymentStatus: true,
    },
  });

  if (!order) {
    return NextResponse.json({ message: "Unknown order." }, { status: 404 });
  }

  if (order.paymentStatus === "paid") {
    return NextResponse.json({ paid: true });
  }

  try {
    const client = createRazorpayClient();
    const amount = Math.round(Number(order.total) * 100);
    const razorpayOrder = await client.orders.create({
      amount,
      currency: "INR",
      receipt: `hw_${order.orderNo}`,
      notes: {
        hardware_order_id: order.id,
        order_no: String(order.orderNo),
      },
    });

    await prisma.hardwareOrder.update({
      where: { id: order.id },
      data: { razorpayOrderId: razorpayOrder.id },
    });

    return NextResponse.json({
      orderId: razorpayOrder.id,
      keyId: getRazorpayKeyId(),
      amount,
      currency: "INR",
    });
  } catch (error) {
    console.error("Could not create a hardware payment order", error);
    return NextResponse.json(
      { message: "We couldn't start the payment. Please try again." },
      { status: 502 },
    );
  }
}
