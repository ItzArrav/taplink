import "server-only";

import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { normalizeHttpUrl } from "@/lib/urls";
import { notifyBillSettled, notifyOrderPlaced } from "@/lib/notifications";
import { dispatchAggregatorStatus } from "@/lib/aggregators";
import { isReusableGuestSession } from "@/lib/guest-session-reuse";
import { pushOrderStatus } from "@/lib/push";
import type {
  BillItemSnapshot,
  GuestContext,
  GuestMessage,
  GuestOrder,
  GuestOrderItem,
  OrderSource,
  OrderStatus,
  PaymentStatus,
  ServiceRequestType,
  SessionBill,
} from "@/types/database";

function token() {
  return randomBytes(24).toString("hex");
}

class SettlementError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "SettlementError";
  }
}

function toNumber(value: Prisma.Decimal | number | null | undefined) {
  if (value === null || value === undefined) return 0;
  return Number(value);
}

const ACTIVE_ORDER_STATUSES = [
  "received",
  "preparing",
  "ready",
  "served",
] as const;

export async function cleanupStaleGuestSessions(olderThanHours = 12) {
  const cutoff = new Date(Date.now() - olderThanHours * 60 * 60 * 1000);
  const result = await prisma.guestSession.updateMany({
    where: {
      status: "open",
      openedAt: { lt: cutoff },
      bills: { none: {} },
      orders: { none: { status: { in: [...ACTIVE_ORDER_STATUSES] } } },
    },
    data: { status: "closed", closedAt: new Date() },
  });
  return result.count;
}

export async function startGuestSession(code: string, existingToken?: string | null) {
  const table = await prisma.venueTable.findFirst({
    where: {
      code: code.toLowerCase(),
      status: { not: "disabled" },
    },
    include: { venue: true },
  });

  if (!table) return null;

  if (existingToken) {
    const existing = await prisma.guestSession.findUnique({
      where: { token: existingToken },
      select: { id: true, token: true, status: true, tableId: true },
    });

    if (isReusableGuestSession(existing, table.id) && existing) {
      return {
        token: existing.token,
        table: table.name,
        venue: table.venue.name,
        sessionId: existing.id,
        reused: true,
      };
    }
  }

  await prisma.guestSession.updateMany({
    where: {
      tableId: table.id,
      status: "open",
      bills: { none: {} },
      orders: { none: { status: { in: [...ACTIVE_ORDER_STATUSES] } } },
    },
    data: { status: "closed", closedAt: new Date() },
  });

  const guestToken = token();

  const session = await prisma.guestSession.create({
    data: {
      venueId: table.venueId,
      tableId: table.id,
      token: guestToken,
    },
  });

  return {
    token: guestToken,
    table: table.name,
    venue: table.venue.name,
    sessionId: session.id,
    reused: false,
  };
}

async function sessionFromToken(guestToken: string) {
  return prisma.guestSession.findUnique({
    where: { token: guestToken },
    include: {
      venue: true,
      table: true,
    },
  });
}

function orderItemsToGuestItems(
  items: Array<{
    id: string;
    name: string;
    price: Prisma.Decimal;
    quantity: number;
    notes: string | null;
  }>,
): GuestOrderItem[] {
  return items.map((item) => ({
    id: item.id,
    name: item.name,
    price: toNumber(item.price),
    quantity: item.quantity,
    notes: item.notes,
  }));
}

const guestOrderSelect = {
  id: true,
  orderNo: true,
  status: true,
  paymentStatus: true,
  paymentMethod: true,
  total: true,
  notes: true,
  createdAt: true,
  trackToken: true,
  items: {
    select: {
      id: true,
      name: true,
      price: true,
      quantity: true,
      notes: true,
    },
  },
} satisfies Prisma.OrderSelect;

type GuestOrderPayload = Prisma.OrderGetPayload<{
  select: typeof guestOrderSelect;
}>;

function orderToGuestOrder(order: GuestOrderPayload): GuestOrder {
  return {
    id: order.id,
    order_no: order.orderNo,
    status: order.status,
    payment_status: order.paymentStatus,
    payment_method: order.paymentMethod,
    total: toNumber(order.total),
    notes: order.notes,
    created_at: order.createdAt.toISOString(),
    track_token: order.trackToken,
    items: orderItemsToGuestItems(order.items),
  };
}

function toGuestMessageRow(
  message: Prisma.GuestMessageGetPayload<Record<string, never>>,
): GuestMessage {
  return {
    id: message.id,
    venue_id: message.venueId,
    table_id: message.tableId,
    session_id: message.sessionId,
    sender: message.sender as GuestMessage["sender"],
    sender_name: message.senderName,
    body: message.body,
    read_by_staff: message.readByStaff,
    created_at: message.createdAt.toISOString(),
  };
}

/**
 * Bills written before the token rollout may contain `orderNo` instead of
 * `order_no`. Normalize both shapes so every receipt consumer sees the same
 * snapshot regardless of when the bill was settled.
 */
export function normalizeBillItems(
  value: Prisma.JsonValue | null | undefined,
): BillItemSnapshot[] {
  if (!Array.isArray(value)) return [];

  const items: BillItemSnapshot[] = [];

  for (const entry of value) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      continue;
    }

    const record = entry as Record<string, unknown>;
    const orderNo =
      typeof record.order_no === "number"
        ? record.order_no
        : typeof record.orderNo === "number"
          ? record.orderNo
          : 0;

    items.push({
      order_no: orderNo,
      name: typeof record.name === "string" ? record.name : "",
      price:
        typeof record.price === "number"
          ? record.price
          : Number(record.price) || 0,
      quantity:
        typeof record.quantity === "number"
          ? record.quantity
          : Number(record.quantity) || 0,
      notes: typeof record.notes === "string" ? record.notes : null,
    });
  }

  return items;
}

function billToSessionBill(
  bill: Prisma.BillGetPayload<Record<string, never>>,
): SessionBill {
  return {
    id: bill.id,
    bill_number: bill.billNumber,
    public_token: bill.publicToken,
    public_token_revoked_at: bill.publicTokenRevokedAt?.toISOString() ?? null,
    venue_id: bill.venueId,
    table_id: bill.tableId,
    session_id: bill.sessionId,
    subtotal: toNumber(bill.subtotal),
    tax_amount: toNumber(bill.taxAmount),
    discount_amount: toNumber(bill.discountAmount),
    grand_total: toNumber(bill.grandTotal),
    payment_method: bill.paymentMethod as SessionBill["payment_method"],
    items_snapshot: normalizeBillItems(bill.itemsSnapshot),
    settled_at: bill.settledAt.toISOString(),
    created_at: bill.createdAt.toISOString(),
  };
}

export async function getGuestContext(
  guestToken: string,
): Promise<GuestContext | null> {
  const session = await sessionFromToken(guestToken);
  if (!session) return null;

  if (session.status === "closed") {
    const bill = await prisma.bill.findUnique({
      where: { sessionId: session.id },
    });

    if (!bill) return null;
  }

  const [categories, items, orders, messages, bill] = await Promise.all([
    prisma.menuCategory.findMany({
      where: { venueId: session.venueId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, sortOrder: true },
    }),
    prisma.menuItem.findMany({
      where: { venueId: session.venueId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        categoryId: true,
        name: true,
        description: true,
        price: true,
        imageUrl: true,
        dietary: true,
        tags: true,
        available: true,
        sortOrder: true,
      },
    }),
    prisma.order.findMany({
      where: { sessionId: session.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: guestOrderSelect,
    }),
    prisma.guestMessage.findMany({
      where: { sessionId: session.id },
      orderBy: { createdAt: "asc" },
      take: 200,
      select: {
        id: true,
        venueId: true,
        tableId: true,
        sessionId: true,
        sender: true,
        senderName: true,
        body: true,
        readByStaff: true,
        createdAt: true,
      },
    }),
    prisma.bill.findUnique({
      where: { sessionId: session.id },
    }),
  ]);

  return {
    ok: true,
    session_id: session.id,
    guest_phone: session.phone,
    venue: {
      id: session.venue.id,
      name: session.venue.name,
      slug: session.venue.slug,
      tagline: session.venue.tagline,
      logo_url: session.venue.logoUrl,
      banner_url: session.venue.bannerUrl,
      currency: session.venue.currency,
      upi_vpa: session.venue.upiVpa,
      google_review_url: session.venue.googleReviewUrl,
      accepting_orders: session.venue.acceptingOrders,
      menu_theme: session.venue.menuTheme,
      accent_color: session.venue.accentColor,
    },
    table: {
      id: session.table.id,
      name: session.table.name,
      code: session.table.code,
      zone: session.table.zone,
    },
    categories: categories.map((category) => ({
      id: category.id,
      name: category.name,
      sort_order: category.sortOrder,
    })),
    items: items.map((item) => ({
      id: item.id,
      category_id: item.categoryId,
      name: item.name,
      description: item.description,
      price: toNumber(item.price),
      image_url: item.imageUrl,
      dietary: item.dietary,
      tags: item.tags,
      available: item.available,
      sort_order: item.sortOrder,
    })),
    orders: orders.map(orderToGuestOrder),
    messages: messages.map(toGuestMessageRow),
    bill: bill ? billToSessionBill(bill) : null,
    session_closed: session.status === "closed",
  };
}

export async function getGuestOrders(
  guestToken: string,
): Promise<GuestOrder[]> {
  const session = await sessionFromToken(guestToken);
  if (!session) return [];

  const orders = await prisma.order.findMany({
    where: { sessionId: session.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: guestOrderSelect,
  });

  return orders.map(orderToGuestOrder);
}

export async function getGuestMessages(
  guestToken: string,
): Promise<GuestMessage[]> {
  const session = await sessionFromToken(guestToken);
  if (!session) return [];

  const messages = await prisma.guestMessage.findMany({
    where: { sessionId: session.id },
    orderBy: { createdAt: "asc" },
    take: 200,
    select: {
      id: true,
      venueId: true,
      tableId: true,
      sessionId: true,
      sender: true,
      senderName: true,
      body: true,
      readByStaff: true,
      createdAt: true,
    },
  });

  return messages.map(toGuestMessageRow);
}

export async function getSessionBill(
  guestToken: string,
): Promise<SessionBill | null> {
  const session = await sessionFromToken(guestToken);
  if (!session) return null;

  const bill = await prisma.bill.findUnique({
    where: { sessionId: session.id },
  });

  return bill ? billToSessionBill(bill) : null;
}

export type PublicBill = SessionBill & {
  venue_name: string;
  table_name: string;
  currency: string;
  venue_logo_url: string | null;
  google_review_url: string;
};

export async function getBillByPublicToken(
  publicToken: string,
): Promise<PublicBill | null> {
  const normalized = publicToken.trim();
  if (!/^[a-zA-Z0-9_-]{16,128}$/.test(normalized)) return null;

  const bill = await prisma.bill.findFirst({
    where: { publicToken: normalized, publicTokenRevokedAt: null },
    include: {
      venue: {
        select: {
          name: true,
          currency: true,
          logoUrl: true,
          googleReviewUrl: true,
        },
      },
      table: { select: { name: true } },
    },
  });

  if (!bill) return null;

  const configuredReview = normalizeHttpUrl(bill.venue.googleReviewUrl ?? "");
  const fallbackReview = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    bill.venue.name,
  )}`;

  return {
    ...billToSessionBill(bill),
    venue_name: bill.venue.name,
    table_name: bill.table.name,
    currency: bill.venue.currency,
    venue_logo_url: bill.venue.logoUrl,
    google_review_url: configuredReview ?? fallbackReview,
  };
}

export type PlaceOrderInput = {
  items: Array<{
    itemId: string;
    quantity: number;
    notes?: string | null;
  }>;
  name: string;
  phone: string;
  notes?: string | null;
};

export async function placeGuestOrder(
  guestToken: string,
  input: PlaceOrderInput,
): Promise<
  | {
      ok: true;
      orderId: string;
      orderNo: number;
      total: number;
    }
  | { ok: false; error: string }
> {
  const session = await sessionFromToken(guestToken);
  if (!session || session.status !== "open") {
    return { ok: false, error: "session_not_found" };
  }

  if (!session.venue.acceptingOrders) {
    return { ok: false, error: "not_accepting_orders" };
  }

  const name = input.name.trim();
  const phone = input.phone.replace(/\D/g, "");
  const notes = input.notes?.trim() || null;

  if (!name || name.length > 80) {
    return { ok: false, error: "invalid_name" };
  }

  if (phone.length < 7 || phone.length > 15) {
    return { ok: false, error: "invalid_phone" };
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { ok: false, error: "empty_cart" };
  }

  const order = await prisma.order.create({
    data: {
      venueId: session.venueId,
      tableId: session.tableId,
      sessionId: session.id,
      customerName: name,
      customerPhone: phone,
      notes,
      status: "received",
      source: "dine_in",
      paymentStatus: "unpaid",
      trackToken: token(),
    },
  });

  let subtotal = 0;

  for (const line of input.items) {
    const menuItem = await prisma.menuItem.findFirst({
      where: {
        id: line.itemId,
        venueId: session.venueId,
        available: true,
      },
    });

    if (!menuItem) {
      throw new Error("Menu item not found");
    }

    const quantity = Math.min(Math.max(line.quantity, 1), 50);
    const lineTotal = toNumber(menuItem.price) * quantity;
    subtotal += lineTotal;

    await prisma.orderItem.create({
      data: {
        orderId: order.id,
        menuItemId: menuItem.id,
        name: menuItem.name,
        price: menuItem.price,
        quantity,
        notes: line.notes?.trim() || null,
      },
    });
  }

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: {
      subtotal,
      tax: 0,
      total: subtotal,
    },
  });

  await prisma.guestSession.update({
    where: { id: session.id },
    data: { name, phone },
  });

  await prisma.orderStatusEvent.create({
    data: {
      orderId: order.id,
      toStatus: "received",
      actorRole: "guest",
    },
  });

  await notifyOrderPlaced({
    venueId: session.venueId,
    orderNo: order.orderNo,
    total: toNumber(updated.total),
    currency: session.venue.currency,
    customerName: name,
    customerPhone: phone,
  }).catch((error) => {
    console.error("Order notification failed", error);
  });

  return {
    ok: true,
    orderId: order.id,
    orderNo: order.orderNo,
    total: toNumber(updated.total),
  };
}

export type PlatformOrderInput = {
  venueId: string;
  source: Exclude<OrderSource, "dine_in">;
  customerName: string;
  customerPhone: string | null;
  notes: string | null;
  paymentStatus: "unpaid" | "paid";
  items: Array<{
    itemId: string;
    quantity: number;
    notes?: string | null;
  }>;
};

export async function createPlatformOrder(
  input: PlatformOrderInput,
): Promise<
  | { ok: true; orderId: string; orderNo: number; total: number }
  | { ok: false; error: string }
> {
  try {
    const order = await prisma.$transaction(async (tx) => {
      const platformTable = await tx.venueTable.upsert({
        where: { code: `platform-${input.venueId}` },
        create: {
          venueId: input.venueId,
          name: "Platform orders",
          code: `platform-${input.venueId}`,
          zone: "External",
          status: "disabled",
        },
        update: {
          name: "Platform orders",
          zone: "External",
          status: "disabled",
        },
      });

      const session = await tx.guestSession.create({
        data: {
          venueId: input.venueId,
          tableId: platformTable.id,
          token: token(),
          status: "open",
        },
      });

      const created = await tx.order.create({
        data: {
          venueId: input.venueId,
          tableId: platformTable.id,
          sessionId: session.id,
          status: "received",
          source: input.source,
          paymentStatus: input.paymentStatus,
          paymentMethod:
            input.paymentStatus === "paid" ? "platform" : null,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          notes: input.notes,
          trackToken: token(),
        },
      });

      let subtotal = 0;

      for (const line of input.items) {
        const menuItem = await tx.menuItem.findFirst({
          where: {
            id: line.itemId,
            venueId: input.venueId,
            available: true,
          },
        });

        if (!menuItem) throw new Error("menu_item_not_found");

        const quantity = Math.min(Math.max(line.quantity, 1), 50);
        subtotal += toNumber(menuItem.price) * quantity;

        await tx.orderItem.create({
          data: {
            orderId: created.id,
            menuItemId: menuItem.id,
            name: menuItem.name,
            price: menuItem.price,
            quantity,
            notes: line.notes?.trim() || null,
          },
        });
      }

      const updated = await tx.order.update({
        where: { id: created.id },
        data: {
          subtotal,
          tax: 0,
          total: subtotal,
        },
      });

      await tx.orderStatusEvent.create({
        data: {
          orderId: created.id,
          toStatus: "received",
          actorRole: input.source,
        },
      });

      return updated;
    });

    return {
      ok: true,
      orderId: order.id,
      orderNo: order.orderNo,
      total: toNumber(order.total),
    };
  } catch (error) {
    if (error instanceof Error && error.message === "menu_item_not_found") {
      return { ok: false, error: "menu_item_not_found" };
    }
    console.error("Create platform order failed", error);
    return { ok: false, error: "create_failed" };
  }
}

export async function requestGuestService(
  guestToken: string,
  type: ServiceRequestType,
) {
  const session = await sessionFromToken(guestToken);
  if (!session || session.status !== "open") {
    return { ok: false, error: "session_not_found" };
  }

  await prisma.serviceRequest.create({
    data: {
      venueId: session.venueId,
      tableId: session.tableId,
      sessionId: session.id,
      type,
      status: "pending",
    },
  });

  return { ok: true };
}

export async function markGuestPaid(
  guestToken: string,
  orderId: string,
  utr?: string | null,
) {
  const session = await sessionFromToken(guestToken);
  if (!session) return { ok: false, error: "session_not_found" };

  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      sessionId: session.id,
    },
  });

  if (!order) return { ok: false, error: "order_not_found" };
  if (order.paymentStatus === "paid") return { ok: true };

  await prisma.order.update({
    where: { id: order.id },
    data: {
      paymentStatus: "pending_verification",
      paymentMethod: "upi",
      upiUtr: utr?.trim() || null,
    },
  });

  return { ok: true };
}

export async function sendGuestMessage(
  guestToken: string,
  body: string,
): Promise<GuestMessage | null> {
  const session = await sessionFromToken(guestToken);
  if (!session || session.status !== "open") return null;

  const message = await prisma.guestMessage.create({
    data: {
      venueId: session.venueId,
      tableId: session.tableId,
      sessionId: session.id,
      sender: "guest",
      senderName: session.name ?? "Guest",
      body: body.trim().slice(0, 1000),
      readByStaff: false,
    },
  });

  return toGuestMessageRow(message);
}

export async function staffUpdateOrder(
  orderId: string,
  status: OrderStatus,
  actor?: { id: string; role: string },
) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order) return { ok: false, error: "order_not_found" };
  if (order.status === status) return { ok: true, status };

  const now = new Date();
  const data: Prisma.OrderUpdateInput = { status };
  if (status === "preparing" && !order.acceptedAt) {
    data.acceptedAt = now;
  }
  if (status === "ready" && !order.readyAt) {
    data.readyAt = now;
  }
  if (status === "served" && !order.servedAt) {
    data.servedAt = now;
  }

  await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id: orderId }, data });
    await tx.orderStatusEvent.create({
      data: {
        orderId,
        fromStatus: order.status,
        toStatus: status,
        actorId: actor?.id ?? null,
        actorRole: actor?.role ?? null,
      },
    });
  });

  if (order.externalOrderId) {
    await dispatchAggregatorStatus(order.id, status).catch((error) => {
      console.error("Aggregator callback failed", error);
    });
  }

  await pushOrderStatus(order.id, status).catch((error) => {
    console.error("Order push failed", error);
  });

  return { ok: true, status };
}

export async function staffSetPayment(
  orderId: string,
  status: PaymentStatus,
  method?: string | null,
) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order) return { ok: false, error: "order_not_found" };

  await prisma.order.update({
    where: { id: orderId },
    data: {
      paymentStatus: status,
      paymentMethod: method ?? order.paymentMethod,
    },
  });

  return { ok: true, status };
}

export async function staffCompleteServiceRequest(requestId: string) {
  const request = await prisma.serviceRequest.findUnique({
    where: { id: requestId },
  });

  if (!request) return { ok: false, error: "request_not_found" };

  await prisma.serviceRequest.update({
    where: { id: requestId },
    data: {
      status: "completed",
      completedAt: new Date(),
    },
  });

  return { ok: true };
}

export async function staffSendMessage(
  sessionId: string,
  body: string,
  senderName: string,
): Promise<GuestMessage | null> {
  const session = await prisma.guestSession.findUnique({
    where: { id: sessionId },
  });

  if (!session) return null;

  const message = await prisma.guestMessage.create({
    data: {
      venueId: session.venueId,
      tableId: session.tableId,
      sessionId: session.id,
      sender: "staff",
      senderName,
      body: body.trim().slice(0, 1000),
      readByStaff: true,
    },
  });

  return toGuestMessageRow(message);
}

export async function staffMarkMessagesRead(sessionId: string) {
  await prisma.guestMessage.updateMany({
    where: {
      sessionId,
      sender: "guest",
      readByStaff: false,
    },
    data: { readByStaff: true },
  });

  return { ok: true };
}

export async function settleSessionBill(input: {
  sessionId: string;
  taxAmount: number;
  discountAmount: number;
  paymentMethod: "cash" | "upi" | "card";
}) {
  const existingBill = await prisma.bill.findUnique({
    where: { sessionId: input.sessionId },
  });

  if (existingBill) {
    return { ok: true as const, bill: billToSessionBill(existingBill) };
  }

  try {
    const bill = await prisma.$transaction(async (tx) => {
      const session = await tx.guestSession.findUnique({
        where: { id: input.sessionId },
      });

      if (!session) throw new SettlementError("session_not_found");

      if (session.status !== "open") {
        const linkedBill = await tx.bill.findUnique({
          where: { sessionId: session.id },
        });
        if (linkedBill) return linkedBill;
        throw new SettlementError("session_closed");
      }

      const orders = await tx.order.findMany({
        where: {
          sessionId: session.id,
          status: { not: "cancelled" },
        },
        include: { items: true },
        orderBy: { createdAt: "asc" },
      });

      if (orders.length === 0) {
        throw new SettlementError("no_billable_orders");
      }

      const subtotal = orders.reduce(
        (sum, order) => sum + toNumber(order.total),
        0,
      );
      const grandTotal = Math.max(
        subtotal + input.taxAmount - input.discountAmount,
        0,
      );

      const itemsSnapshot: BillItemSnapshot[] = orders.flatMap((order) =>
        order.items.map((item) => ({
          order_no: order.orderNo,
          name: item.name,
          price: toNumber(item.price),
          quantity: item.quantity,
          notes: item.notes,
        })),
      );

      const settledAt = new Date();

      const created = await tx.bill.create({
        data: {
          publicToken: token(),
          venueId: session.venueId,
          tableId: session.tableId,
          sessionId: session.id,
          subtotal,
          taxAmount: input.taxAmount,
          discountAmount: input.discountAmount,
          grandTotal,
          paymentMethod: input.paymentMethod,
          itemsSnapshot,
          settledAt,
        },
      });

      await tx.order.updateMany({
        where: {
          sessionId: session.id,
          status: { not: "cancelled" },
          paymentStatus: { not: "paid" },
        },
        data: {
          paymentStatus: "paid",
          paymentMethod: input.paymentMethod,
        },
      });

      await tx.guestSession.update({
        where: { id: session.id },
        data: { status: "closed", closedAt: settledAt },
      });

      return created;
    });

    const settledSession = await prisma.guestSession.findUnique({
      where: { id: input.sessionId },
      select: { phone: true, venue: { select: { currency: true } } },
    });

    await notifyBillSettled({
      venueId: bill.venueId,
      billNumber: bill.billNumber,
      grandTotal: toNumber(bill.grandTotal),
      currency: settledSession?.venue.currency ?? "INR",
      paymentMethod: bill.paymentMethod,
      customerPhone: settledSession?.phone ?? null,
    }).catch((error) => {
      console.error("Bill notification failed", error);
    });

    return { ok: true as const, bill: billToSessionBill(bill) };
  } catch (error) {
    if (error instanceof SettlementError) {
      return { ok: false as const, error: error.code };
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      // A concurrent request may have settled the same session first.
      const bill = await prisma.bill.findUnique({
        where: { sessionId: input.sessionId },
      });
      if (bill) {
        return { ok: true as const, bill: billToSessionBill(bill) };
      }
    }

    console.error("Failed to settle bill", error);
    return { ok: false as const, error: "settle_failed" };
  }
}
