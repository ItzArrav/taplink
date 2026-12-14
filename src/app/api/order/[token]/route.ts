import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TOKEN_RE = /^[a-f0-9]{32,80}$/;

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  if (!TOKEN_RE.test(token)) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const order = await prisma.order.findUnique({
    where: { trackToken: token },
    select: {
      orderNo: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      acceptedAt: true,
      readyAt: true,
      servedAt: true,
      total: true,
      items: {
        select: { name: true, quantity: true, price: true },
        orderBy: { createdAt: "asc" },
      },
      table: { select: { name: true } },
      venue: { select: { name: true, slug: true, currency: true } },
      statusEvents: {
        select: { toStatus: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!order) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  return NextResponse.json(
    {
      orderNo: order.orderNo,
      status: order.status,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      acceptedAt: order.acceptedAt?.toISOString() ?? null,
      readyAt: order.readyAt?.toISOString() ?? null,
      servedAt: order.servedAt?.toISOString() ?? null,
      total: Number(order.total),
      currency: order.venue.currency,
      table: order.table.name,
      venue: { name: order.venue.name, slug: order.venue.slug },
      items: order.items.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        price: Number(item.price),
      })),
      events: order.statusEvents.map((event) => ({
        status: event.toStatus,
        at: event.createdAt.toISOString(),
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
