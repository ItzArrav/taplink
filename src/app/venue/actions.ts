"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { recordAuditEvent } from "@/lib/audit-log";
import * as dineService from "@/lib/dine-service";
import {
  canAccessVenue,
  getCurrentProfile,
  getVenueForProfile,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  platformOrderSchema,
  settleBillSchema,
  staffMessageSchema,
} from "@/lib/dine-validation";
import type {
  BillPaymentMethod,
  GuestMessage,
  OrderStatus,
  PaymentStatus,
  SessionBill,
  StaffPermission,
} from "@/types/database";

export type StaffActionResult = { ok: true } | { ok: false; error: string };
type VenueAccessResult =
  | { ok: true; venueId: string }
  | { ok: false; error: string };
export type SettleBillResult =
  | { ok: true; bill: SessionBill }
  | { ok: false; error: string };
export type CreatePlatformOrderResult =
  | { ok: true; orderId: string; orderNo: number }
  | { ok: false; error: string };

const orderStatusSchema = z.enum([
  "received",
  "preparing",
  "ready",
  "served",
  "completed",
  "cancelled",
]);
const paymentStatusSchema = z.enum([
  "unpaid",
  "pending_verification",
  "paid",
  "refunded",
]);
const uuidSchema = z.string().uuid();

function failure(error: unknown, fallback: string): { ok: false; error: string } {
  console.error("Staff action failed", error);
  return { ok: false, error: fallback };
}

async function requireVenueAccess(
  venueId: string,
  permissions: readonly StaffPermission[],
): Promise<VenueAccessResult> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  const allowed = await canAccessVenue(profile, venueId, permissions);
  if (!allowed) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  return { ok: true, venueId };
}

async function requireOrderAccess(
  orderId: string,
  permissions: readonly StaffPermission[],
): Promise<VenueAccessResult> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { venueId: true },
  });

  if (!order) {
    return { ok: false, error: "That order could not be found." };
  }

  return requireVenueAccess(order.venueId, permissions);
}

async function requireServiceRequestAccess(
  requestId: string,
): Promise<VenueAccessResult> {
  const request = await prisma.serviceRequest.findUnique({
    where: { id: requestId },
    select: { venueId: true },
  });

  if (!request) {
    return { ok: false, error: "That request could not be found." };
  }

  return requireVenueAccess(request.venueId, ["orders"]);
}

async function requireSessionAccess(
  sessionId: string,
  permissions: readonly StaffPermission[],
): Promise<VenueAccessResult> {
  const session = await prisma.guestSession.findUnique({
    where: { id: sessionId },
    select: { venueId: true },
  });

  if (!session) {
    return { ok: false, error: "That table session could not be found." };
  }

  return requireVenueAccess(session.venueId, permissions);
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
): Promise<StaffActionResult> {
  const parsedOrder = uuidSchema.safeParse(orderId);
  const parsedStatus = orderStatusSchema.safeParse(status);
  if (!parsedOrder.success || !parsedStatus.success) {
    return { ok: false, error: "Invalid order update." };
  }

  const access = await requireOrderAccess(parsedOrder.data, [
    "orders",
    "kitchen",
  ]);
  if (!access.ok) return access;

  const profile = await getCurrentProfile();

  try {
    const result = await dineService.staffUpdateOrder(
      parsedOrder.data,
      parsedStatus.data,
      profile ? { id: profile.id, role: profile.role } : undefined,
    );

    if (!result.ok) {
      return failure(result.error, "That order could not be updated.");
    }
  } catch (error) {
    return failure(error, "That order could not be updated.");
  }

  if (profile) {
    await recordAuditEvent({
      actor: profile,
      venueId: access.venueId,
      action: "order.status.updated",
      entityType: "order",
      entityId: parsedOrder.data,
      metadata: { status: parsedStatus.data },
    });
  }

  revalidatePath("/venue");
  revalidatePath("/venue/kitchen");
  return { ok: true };
}

export async function updatePaymentStatus(
  orderId: string,
  status: PaymentStatus,
  method?: string,
): Promise<StaffActionResult> {
  const parsedOrder = uuidSchema.safeParse(orderId);
  const parsedStatus = paymentStatusSchema.safeParse(status);
  if (!parsedOrder.success || !parsedStatus.success) {
    return { ok: false, error: "Invalid payment update." };
  }

  const access = await requireOrderAccess(parsedOrder.data, ["billing"]);
  if (!access.ok) return access;

  try {
    const result = await dineService.staffSetPayment(
      parsedOrder.data,
      parsedStatus.data,
      method?.slice(0, 20) || null,
    );

    if (!result.ok) {
      return failure(result.error, "That payment could not be updated.");
    }
  } catch (error) {
    return failure(error, "That payment could not be updated.");
  }

  const profile = await getCurrentProfile();
  if (profile) {
    await recordAuditEvent({
      actor: profile,
      venueId: access.venueId,
      action: "order.payment.updated",
      entityType: "order",
      entityId: parsedOrder.data,
      metadata: { status: parsedStatus.data, method: method || null },
    });
  }

  revalidatePath("/venue");
  return { ok: true };
}

export async function completeServiceRequest(
  requestId: string,
): Promise<StaffActionResult> {
  const parsed = uuidSchema.safeParse(requestId);
  if (!parsed.success) {
    return { ok: false, error: "Invalid request." };
  }

  const access = await requireServiceRequestAccess(parsed.data);
  if (!access.ok) return access;

  try {
    const result = await dineService.staffCompleteServiceRequest(parsed.data);

    if (!result.ok) {
      return failure(result.error, "That request could not be completed.");
    }
  } catch (error) {
    return failure(error, "That request could not be completed.");
  }

  const profile = await getCurrentProfile();
  if (profile) {
    await recordAuditEvent({
      actor: profile,
      venueId: access.venueId,
      action: "service_request.completed",
      entityType: "service_request",
      entityId: parsed.data,
    });
  }

  revalidatePath("/venue");
  return { ok: true };
}

export async function settleSessionBill(
  sessionId: string,
  taxAmount: number,
  discountAmount: number,
  paymentMethod: BillPaymentMethod,
): Promise<SettleBillResult> {
  const parsed = settleBillSchema.safeParse({
    sessionId,
    taxAmount,
    discountAmount,
    paymentMethod,
  });

  if (!parsed.success) {
    return { ok: false, error: "Check the tax, discount, and payment method." };
  }

  const access = await requireSessionAccess(parsed.data.sessionId, [
    "billing",
  ]);
  if (!access.ok) return access;

  let result: Awaited<ReturnType<typeof dineService.settleSessionBill>>;
  try {
    result = await dineService.settleSessionBill({
      sessionId: parsed.data.sessionId,
      taxAmount: parsed.data.taxAmount,
      discountAmount: parsed.data.discountAmount,
      paymentMethod: parsed.data.paymentMethod,
    });
  } catch (error) {
    return failure(error, "That bill could not be settled.");
  }

  if (!result.ok) {
    return failure(result.error, "That bill could not be settled.");
  }

  if (!result.bill) {
    return failure("Settling returned no bill", "That bill could not be settled.");
  }

  const profile = await getCurrentProfile();
  if (profile) {
    await recordAuditEvent({
      actor: profile,
      venueId: access.venueId,
      action: "bill.settled",
      entityType: "bill",
      entityId: result.bill.id,
      metadata: {
        paymentMethod: parsed.data.paymentMethod,
        grandTotal: result.bill.grand_total,
        taxAmount: parsed.data.taxAmount,
        discountAmount: parsed.data.discountAmount,
      },
    });
  }

  revalidatePath("/venue");
  revalidatePath("/venue/kitchen");
  return { ok: true, bill: result.bill };
}

export async function revokeBillReceipt(
  billId: string,
): Promise<StaffActionResult> {
  const parsed = uuidSchema.safeParse(billId);
  if (!parsed.success) {
    return { ok: false, error: "Invalid bill." };
  }

  const bill = await prisma.bill.findUnique({
    where: { id: parsed.data },
    select: { id: true, venueId: true },
  });
  if (!bill) {
    return { ok: false, error: "That bill could not be found." };
  }

  const access = await requireVenueAccess(bill.venueId, ["billing"]);
  if (!access.ok) return access;

  try {
    await prisma.bill.update({
      where: { id: bill.id },
      data: { publicTokenRevokedAt: new Date() },
    });
  } catch (error) {
    return failure(error, "That receipt link could not be revoked.");
  }

  const profile = await getCurrentProfile();
  if (profile) {
    await recordAuditEvent({
      actor: profile,
      venueId: bill.venueId,
      action: "bill.receipt.revoked",
      entityType: "bill",
      entityId: bill.id,
    });
  }

  revalidatePath("/venue");
  return { ok: true };
}

export async function createPlatformOrder(
  input: unknown,
): Promise<CreatePlatformOrderResult> {
  const parsed = platformOrderSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Check the platform, customer, and items." };
  }

  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  const venue = await getVenueForProfile(profile);
  if (
    !venue ||
    !(await canAccessVenue(profile, venue.id, ["orders"]))
  ) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  let result: Awaited<ReturnType<typeof dineService.createPlatformOrder>>;
  try {
    result = await dineService.createPlatformOrder({
      venueId: venue.id,
      source: parsed.data.source,
      customerName: parsed.data.customerName,
      customerPhone: parsed.data.customerPhone || null,
      notes: parsed.data.notes || null,
      paymentStatus: parsed.data.paymentStatus,
      items: parsed.data.items.map((item) => ({
        itemId: item.itemId,
        quantity: item.quantity,
        notes: item.notes,
      })),
    });
  } catch (error) {
    return failure(error, "That platform order could not be created.");
  }

  if (!result.ok) {
    return {
      ok: false,
      error:
        result.error === "menu_item_not_found"
          ? "One of the menu items is unavailable. Refresh and try again."
          : "That platform order could not be created.",
    };
  }

  await recordAuditEvent({
    actor: profile,
    venueId: venue.id,
    action: "order.platform.created",
    entityType: "order",
    entityId: result.orderId,
    metadata: { source: parsed.data.source, orderNo: result.orderNo },
  });

  revalidatePath("/venue");
  revalidatePath("/venue/kitchen");
  return {
    ok: true,
    orderId: result.orderId,
    orderNo: result.orderNo,
  };
}

export type StaffMessagesResult =
  | { ok: true; messages: GuestMessage[] }
  | { ok: false; error: string };

export async function fetchStaffMessages(
  sessionId: string,
): Promise<StaffMessagesResult> {
  const parsedSession = uuidSchema.safeParse(sessionId);
  if (!parsedSession.success) {
    return { ok: false, error: "That chat is not available." };
  }

  const access = await requireSessionAccess(parsedSession.data, ["orders"]);
  if (!access.ok) {
    return { ok: false, error: access.error };
  }

  let rows: Awaited<ReturnType<typeof prisma.guestMessage.findMany>> = [];
  try {
    rows = await prisma.guestMessage.findMany({
      where: { sessionId: parsedSession.data },
      orderBy: { createdAt: "asc" },
      take: 200,
    });
  } catch (error) {
    return failure(error, "That chat is not available.");
  }

  const messages: GuestMessage[] = rows.map((row) => ({
    id: row.id,
    venue_id: row.venueId,
    table_id: row.tableId,
    session_id: row.sessionId,
    sender: row.sender as GuestMessage["sender"],
    sender_name: row.senderName,
    body: row.body,
    read_by_staff: row.readByStaff,
    created_at: row.createdAt.toISOString(),
  }));

  return { ok: true, messages };
}

export type StaffMessageResult =
  | { ok: true; message: GuestMessage }
  | { ok: false; error: string };

export async function sendStaffMessage(
  sessionId: string,
  body: string,
): Promise<StaffMessageResult> {
  const parsed = staffMessageSchema.safeParse({ sessionId, body });
  if (!parsed.success) {
    return { ok: false, error: "Write a message before sending." };
  }

  const access = await requireSessionAccess(parsed.data.sessionId, ["orders"]);
  if (!access.ok) return access;

  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, error: "That message could not be sent." };
  }

  let message: GuestMessage | null = null;
  try {
    message = await dineService.staffSendMessage(
      parsed.data.sessionId,
      parsed.data.body,
      profile.email,
    );
  } catch (error) {
    return failure(error, "That message could not be sent.");
  }

  if (!message) {
    return { ok: false, error: "That message could not be sent." };
  }

  await recordAuditEvent({
    actor: profile,
    venueId: access.venueId,
    action: "guest_message.sent",
    entityType: "guest_message",
    entityId: message.id,
    metadata: { sessionId: parsed.data.sessionId },
  });

  revalidatePath("/venue");
  return { ok: true, message };
}

export async function markStaffMessagesRead(
  sessionId: string,
): Promise<StaffActionResult> {
  const parsed = uuidSchema.safeParse(sessionId);
  if (!parsed.success) {
    return { ok: false, error: "That chat is not available." };
  }

  const access = await requireSessionAccess(parsed.data, ["orders"]);
  if (!access.ok) return access;

  try {
    const result = await dineService.staffMarkMessagesRead(parsed.data);
    if (!result.ok) {
      return failure("Marking messages read failed", "That chat could not be updated.");
    }
  } catch (error) {
    return failure(error, "That chat could not be updated.");
  }

  revalidatePath("/venue");
  return { ok: true };
}

export async function setAcceptingOrders(
  accepting: boolean,
): Promise<StaffActionResult> {
  if (typeof accepting !== "boolean") {
    return { ok: false, error: "Invalid setting." };
  }

  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  const venue = await getVenueForProfile(profile);
  if (!venue || !(await canAccessVenue(profile, venue.id, ["orders"]))) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  try {
    await prisma.venue.update({
      where: { id: venue.id },
      data: { acceptingOrders: accepting },
    });
  } catch (error) {
    return failure(error, "That setting could not be updated.");
  }

  await recordAuditEvent({
    actor: profile,
    venueId: venue.id,
    action: "venue.accepting_orders.updated",
    entityType: "venue",
    entityId: venue.id,
    metadata: { acceptingOrders: accepting },
  });

  revalidatePath("/venue");
  revalidatePath("/venue/settings");
  revalidatePath("/menu");
  return { ok: true };
}
