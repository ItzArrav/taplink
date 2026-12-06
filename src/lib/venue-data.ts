import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { normalizeBillItems } from "@/lib/dine-service";
import type {
  BillRow,
  StaffOrder,
  StaffServiceRequest,
} from "@/types/database";

const orderSelect = {
  id: true,
  orderNo: true,
  venueId: true,
  tableId: true,
  sessionId: true,
  status: true,
  source: true,
  paymentStatus: true,
  paymentMethod: true,
  upiUtr: true,
  customerName: true,
  customerPhone: true,
  notes: true,
  subtotal: true,
  tax: true,
  total: true,
  createdAt: true,
  updatedAt: true,
  items: {
    select: {
      id: true,
      orderId: true,
      menuItemId: true,
      name: true,
      price: true,
      quantity: true,
      notes: true,
      createdAt: true,
    },
  },
} satisfies Prisma.OrderSelect;

type OrderPayload = Prisma.OrderGetPayload<{ select: typeof orderSelect }>;

function toStaffOrder(
  order: OrderPayload,
  tableName: string | null,
  tableZone: string | null,
): StaffOrder {
  return {
    id: order.id,
    order_no: order.orderNo,
    venue_id: order.venueId,
    table_id: order.tableId,
    session_id: order.sessionId,
    status: order.status,
    source: order.source,
    payment_status: order.paymentStatus,
    payment_method: order.paymentMethod,
    upi_utr: order.upiUtr,
    customer_name: order.customerName,
    customer_phone: order.customerPhone,
    notes: order.notes,
    subtotal: Number(order.subtotal),
    tax: Number(order.tax),
    total: Number(order.total),
    created_at: order.createdAt.toISOString(),
    updated_at: order.updatedAt.toISOString(),
    table_name: tableName,
    table_zone: tableZone,
    order_items: order.items.map((item) => ({
      id: item.id,
      order_id: item.orderId,
      menu_item_id: item.menuItemId,
      name: item.name,
      price: Number(item.price),
      quantity: item.quantity,
      notes: item.notes,
      created_at: item.createdAt.toISOString(),
    })),
  };
}

export type VenueBoardData = {
  orders: StaffOrder[];
  requests: StaffServiceRequest[];
  bills: BillRow[];
};

export async function getVenueBoardData(
  venueId: string,
): Promise<VenueBoardData> {
  const [orders, tables, requests] = await Promise.all([
    prisma.order.findMany({
      where: { venueId },
      orderBy: { createdAt: "desc" },
      take: 40,
      select: orderSelect,
    }),
    prisma.venueTable.findMany({
      where: { venueId },
      select: { id: true, name: true, zone: true },
    }),
    prisma.serviceRequest.findMany({
      where: { venueId, status: "pending" },
      orderBy: { createdAt: "asc" },
      take: 20,
      select: {
        id: true,
        venueId: true,
        tableId: true,
        sessionId: true,
        type: true,
        status: true,
        createdAt: true,
        acknowledgedAt: true,
        completedAt: true,
      },
    }),
  ]);

  const tableName = new Map(tables.map((table) => [table.id, table.name]));
  const tableZone = new Map(tables.map((table) => [table.id, table.zone]));
  const sessionIds = [...new Set(orders.map((order) => order.sessionId))];

  const bills = sessionIds.length
    ? await prisma.bill.findMany({
        where: { sessionId: { in: sessionIds } },
        orderBy: { settledAt: "desc" },
        select: {
          id: true,
          billNumber: true,
          publicToken: true,
          publicTokenRevokedAt: true,
          venueId: true,
          tableId: true,
          sessionId: true,
          subtotal: true,
          taxAmount: true,
          discountAmount: true,
          grandTotal: true,
          paymentMethod: true,
          itemsSnapshot: true,
          settledAt: true,
          createdAt: true,
        },
      })
    : [];

  return {
    orders: orders.map((order) =>
      toStaffOrder(
        order,
        tableName.get(order.tableId) ?? null,
        tableZone.get(order.tableId) ?? null,
      ),
    ),
    requests: requests.map((request) => ({
      id: request.id,
      venue_id: request.venueId,
      table_id: request.tableId,
      session_id: request.sessionId,
      type: request.type,
      status: request.status,
      created_at: request.createdAt.toISOString(),
      acknowledged_at: request.acknowledgedAt?.toISOString() ?? null,
      completed_at: request.completedAt?.toISOString() ?? null,
      table_name: tableName.get(request.tableId) ?? null,
    })),
    bills: bills.map((bill) => ({
      id: bill.id,
      bill_number: bill.billNumber,
      public_token: bill.publicToken,
      public_token_revoked_at: bill.publicTokenRevokedAt?.toISOString() ?? null,
      venue_id: bill.venueId,
      table_id: bill.tableId,
      session_id: bill.sessionId,
      subtotal: Number(bill.subtotal),
      tax_amount: Number(bill.taxAmount),
      discount_amount: Number(bill.discountAmount),
      grand_total: Number(bill.grandTotal),
      payment_method: bill.paymentMethod as BillRow["payment_method"],
      items_snapshot: normalizeBillItems(bill.itemsSnapshot),
      settled_at: bill.settledAt.toISOString(),
      created_at: bill.createdAt.toISOString(),
    })),
  };
}

export async function getKitchenOrders(venueId: string): Promise<StaffOrder[]> {
  const orders = await prisma.order.findMany({
    where: {
      venueId,
      status: { in: ["received", "preparing", "ready"] },
    },
    orderBy: { createdAt: "asc" },
    take: 100,
    select: {
      ...orderSelect,
      table: { select: { name: true, zone: true } },
    },
  });

  return orders.map((order) =>
    toStaffOrder(
      order,
      order.source === "dine_in"
        ? (order.table?.name ?? null)
        : (order.customerName ?? order.source.replace(/_/g, " ")),
      order.table?.zone ?? null,
    ),
  );
}
