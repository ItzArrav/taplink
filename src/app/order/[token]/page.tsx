import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { OrderTracker, type OrderTrackData } from "./order-tracker";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order tracking — TapLink",
  robots: { index: false, follow: false },
};

const TOKEN_RE = /^[a-f0-9]{32,80}$/;

export default async function OrderTrackingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!TOKEN_RE.test(token)) notFound();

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
      table: { select: { name: true, code: true } },
      venue: { select: { name: true, slug: true, currency: true } },
      statusEvents: {
        select: { toStatus: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!order) notFound();

  const data: OrderTrackData = {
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
  };

  return (
    <main className="container-page flex min-h-[100dvh] max-w-lg flex-col justify-center py-8">
      {order.table.code && (
        <Link
          href={`/t/${order.table.code}`}
          className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-ink/40 transition hover:text-ink"
        >
          ← Back to menu
        </Link>
      )}
      <OrderTracker token={token} initial={data} />
    </main>
  );
}
