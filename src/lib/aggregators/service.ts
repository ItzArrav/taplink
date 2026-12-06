import "server-only";

import { createHmac } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { notifyAggregatorOrder } from "@/lib/notifications";
import type {
  AggregatorProvider,
  AggregatorStatus,
  CallbackPayload,
  NormalizedAggregatorOrder,
} from "./types";

function toNumber(value: Prisma.Decimal | number | null | undefined) {
  if (value === null || value === undefined) return 0;
  return Number(value);
}

function randomToken() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

export type CreateAggregatorResult =
  | {
      ok: true;
      orderId: string;
      orderNo: number;
      total: number;
      idempotent: boolean;
    }
  | { ok: false; error: string };

export async function createAggregatorOrder(
  input: NormalizedAggregatorOrder,
): Promise<CreateAggregatorResult> {
  const existing = await prisma.aggregatorOrder.findUnique({
    where: {
      provider_externalOrderId: {
        provider: input.provider,
        externalOrderId: input.externalOrderId,
      },
    },
    include: { order: { select: { id: true, orderNo: true, total: true } } },
  });

  if (existing) {
    if (existing.order) {
      return {
        ok: true,
        orderId: existing.order.id,
        orderNo: existing.order.orderNo,
        total: toNumber(existing.order.total),
        idempotent: true,
      };
    }
    return { ok: false, error: "duplicate_without_order" };
  }

  const venue = await prisma.venue.findUnique({
    where: { id: input.venueId },
    select: { id: true, branchId: true, currency: true },
  });

  if (!venue) return { ok: false, error: "venue_not_found" };

  const resolvedBranchId = input.branchId ?? venue.branchId;
  if (input.branchId && venue.branchId && input.branchId !== venue.branchId) {
    return { ok: false, error: "branch_mismatch" };
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      const platformTable = await tx.venueTable.upsert({
        where: { code: `platform-${venue.id}` },
        create: {
          venueId: venue.id,
          name: `${input.provider} orders`,
          code: `platform-${venue.id}`,
          zone: "External",
          status: "disabled",
        },
        update: {
          name: `${input.provider} orders`,
          zone: "External",
          status: "disabled",
        },
      });

      const session = await tx.guestSession.create({
        data: {
          venueId: venue.id,
          tableId: platformTable.id,
          token: randomToken(),
          status: "open",
          name: input.customerName,
          phone: input.customerPhone,
        },
      });

      const order = await tx.order.create({
        data: {
          venueId: venue.id,
          branchId: resolvedBranchId,
          tableId: platformTable.id,
          sessionId: session.id,
          externalOrderId: `${input.provider}:${input.externalOrderId}`,
          status: "received",
          source: input.provider,
          paymentStatus: input.paymentStatus,
          paymentMethod: input.paymentStatus === "paid" ? input.provider : null,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          notes: input.notes,
        },
      });

      let subtotal = 0;

      for (const line of input.lines) {
        let menuItem = null;

        if (line.menuItemId) {
          menuItem = await tx.menuItem.findFirst({
            where: { id: line.menuItemId, venueId: venue.id },
          });
        }

        if (!menuItem) {
          menuItem = await tx.menuItem.findFirst({
            where: {
              venueId: venue.id,
              name: { equals: line.name, mode: "insensitive" },
            },
          });
        }

        const unitPriceMajor = menuItem
          ? toNumber(menuItem.price)
          : line.unitPriceMinor / 100;
        subtotal += unitPriceMajor * line.quantity;

        await tx.orderItem.create({
          data: {
            orderId: order.id,
            menuItemId: menuItem?.id ?? null,
            name: menuItem?.name ?? line.name,
            price: unitPriceMajor,
            quantity: line.quantity,
            notes: line.notes,
          },
        });
      }

      const tax = input.taxMinor / 100;
      const packing = input.packingMinor / 100;
      const discount = input.discountMinor / 100;
      const total = Math.max(subtotal + tax + packing - discount, 0);

      const updated = await tx.order.update({
        where: { id: order.id },
        data: {
          subtotal,
          tax,
          packingAmount: packing,
          discountAmount: discount,
          total,
        },
      });

      const aggregatorOrder = await tx.aggregatorOrder.create({
        data: {
          provider: input.provider,
          externalOrderId: input.externalOrderId,
          venueId: venue.id,
          branchId: resolvedBranchId,
          orderId: updated.id,
          status: "received",
          payload: input.raw as Prisma.InputJsonValue,
        },
      });

      return { order: updated, aggregatorOrder };
    });

    await notifyAggregatorOrder({
      venueId: venue.id,
      provider: input.provider,
      orderNo: created.order.orderNo,
      total: toNumber(created.order.total),
      currency: input.currency || venue.currency,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
    }).catch((error) => {
      console.error("Aggregator notification failed", error);
    });

    return {
      ok: true,
      orderId: created.order.id,
      orderNo: created.order.orderNo,
      total: toNumber(created.order.total),
      idempotent: false,
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const duplicate = await prisma.aggregatorOrder.findUnique({
        where: {
          provider_externalOrderId: {
            provider: input.provider,
            externalOrderId: input.externalOrderId,
          },
        },
        include: { order: { select: { id: true, orderNo: true, total: true } } },
      });
      if (duplicate?.order) {
        return {
          ok: true,
          orderId: duplicate.order.id,
          orderNo: duplicate.order.orderNo,
          total: toNumber(duplicate.order.total),
          idempotent: true,
        };
      }
    }

    console.error("Aggregator order creation failed", error);
    return { ok: false, error: "create_failed" };
  }
}

function mapStatus(status: string): AggregatorStatus {
  switch (status) {
    case "preparing":
      return "preparing";
    case "ready":
    case "served":
      return "ready";
    case "cancelled":
      return "rejected";
    default:
      return "accepted";
  }
}

function signBody(body: string, secret?: string) {
  if (!secret) return null;
  return createHmac("sha256", secret).update(body).digest("hex");
}

export async function dispatchAggregatorStatus(
  orderId: string,
  status: string,
) {
  const aggregatorOrder = await prisma.aggregatorOrder.findUnique({
    where: { orderId },
    include: { order: { select: { orderNo: true } } },
  });
  if (!aggregatorOrder) return { ok: false as const, reason: "not_aggregator" };

  const provider = aggregatorOrder.provider as AggregatorProvider;
  const callbackStatus = mapStatus(status);
  const callbackUrl = process.env[`${provider.toUpperCase()}_CALLBACK_URL`];

  await prisma.aggregatorOrder.update({
    where: { id: aggregatorOrder.id },
    data: { status: callbackStatus },
  });

  if (!callbackUrl) {
    return { ok: true as const, delivered: false };
  }

  const payload: CallbackPayload = {
    provider,
    externalOrderId: aggregatorOrder.externalOrderId,
    orderId,
    orderNo: aggregatorOrder.order?.orderNo ?? 0,
    status: callbackStatus,
    venueId: aggregatorOrder.venueId,
    branchId: aggregatorOrder.branchId,
    updatedAt: new Date().toISOString(),
  };
  const body = JSON.stringify(payload);
  const secret = process.env[`${provider.toUpperCase()}_WEBHOOK_SECRET`];
  const signature = signBody(body, secret);

  try {
    const response = await fetch(callbackUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-TapLink-Provider": provider,
        ...(signature ? { "X-TapLink-Signature": signature } : {}),
      },
      body,
      signal: AbortSignal.timeout(6000),
    });

    await prisma.aggregatorOrder.update({
      where: { id: aggregatorOrder.id },
      data: { lastCallbackAt: new Date() },
    });

    return { ok: response.ok, delivered: true, status: response.status };
  } catch (error) {
    console.error("Aggregator status callback failed", error);
    return { ok: false as const, delivered: false };
  }
}

export async function buildMenuFeed(venueId: string) {
  const venue = await prisma.venue.findUnique({
    where: { id: venueId },
    select: { id: true, name: true, currency: true, branchId: true },
  });
  if (!venue) return null;

  const items = await prisma.menuItem.findMany({
    where: { venueId },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      description: true,
      price: true,
      available: true,
      categoryId: true,
    },
  });

  return {
    venueId: venue.id,
    venueName: venue.name,
    branchId: venue.branchId,
    currency: venue.currency,
    updatedAt: new Date().toISOString(),
    items: items.map((item) => ({
      id: item.id,
      name: item.name,
      description: item.description,
      priceMinor: Math.round(toNumber(item.price) * 100),
      available: item.available,
      categoryId: item.categoryId,
    })),
  };
}

export async function publishMenuAvailability(venueId: string) {
  const feed = await buildMenuFeed(venueId);
  if (!feed) return;

  const providers: AggregatorProvider[] = ["zomato", "swiggy", "ondc"];
  const body = JSON.stringify(feed);

  await Promise.allSettled(
    providers.map(async (provider) => {
      const url = process.env[`${provider.toUpperCase()}_MENU_WEBHOOK_URL`];
      if (!url) return;
      const secret = process.env[`${provider.toUpperCase()}_WEBHOOK_SECRET`];
      const signature = signBody(body, secret);

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-TapLink-Provider": provider,
          ...(signature ? { "X-TapLink-Signature": signature } : {}),
        },
        body,
        signal: AbortSignal.timeout(6000),
      });

      if (!response.ok) {
        console.warn(`${provider} menu sync failed`, response.status);
      }
    }),
  );
}

export async function updateMenuAvailabilityFromFeed(input: {
  venueId: string;
  items: Array<{ id?: string; name?: string; available?: boolean }>;
}) {
  let updated = 0;
  for (const item of input.items) {
    if (typeof item.available !== "boolean") continue;

    const match = item.id
      ? await prisma.menuItem.findFirst({
          where: { id: item.id, venueId: input.venueId },
          select: { id: true },
        })
      : item.name
        ? await prisma.menuItem.findFirst({
            where: {
              venueId: input.venueId,
              name: { equals: item.name, mode: "insensitive" },
            },
            select: { id: true },
          })
        : null;

    if (!match) continue;
    await prisma.menuItem.update({
      where: { id: match.id },
      data: { available: item.available },
    });
    updated += 1;
  }

  return { updated };
}
