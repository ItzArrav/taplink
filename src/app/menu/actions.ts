"use server";

import {
  getGuestMessages,
  getSessionBill,
  markGuestPaid as markOrderPaid,
  placeGuestOrder as placeOrder,
  requestGuestService as requestService,
  sendGuestMessage as sendChatMessage,
} from "@/lib/dine-service";
import { getGuestToken } from "@/lib/guest-session";
import { checkRateLimit, hashRateLimitKey } from "@/lib/rate-limit";
import {
  guestMessageSchema,
  guestOrderSchema,
  markPaidSchema,
  serviceRequestSchema,
} from "@/lib/dine-validation";
import { firstZodError } from "@/lib/validation";
import type {
  GuestMessage,
  PlaceOrderResponse,
  SessionBill,
} from "@/types/database";

export type PlaceOrderResult =
  | { ok: true; order: PlaceOrderResponse }
  | { ok: false; error: string };

export type SimpleResult =
  | { ok: true }
  | { ok: false; error: string };

async function enforceGuestRateLimit(
  token: string,
  action: string,
  limit: number,
  windowSeconds: number,
): Promise<SimpleResult> {
  const result = await checkRateLimit(
    `guest:${action}:${hashRateLimitKey(token)}`,
    { limit, windowSeconds, prefix: "guest" },
  );

  if (result.success) return { ok: true };

  return {
    ok: false,
    error: `Too many requests. Try again in ${result.retryAfterSeconds ?? 30} seconds.`,
  };
}

function friendlyDbError(message: string): string {
  if (message.includes("Menu item is unavailable")) {
    return "One of your items just sold out. Please refresh the menu and try again.";
  }
  if (message.includes("Menu item not found")) {
    return "One of your items is no longer on the menu.";
  }
  return "We couldn't place your order. Please try again.";
}

export async function placeGuestOrder(input: unknown): Promise<PlaceOrderResult> {
  const parsed = guestOrderSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: firstZodError(parsed.error) };
  }

  const token = await getGuestToken();
  if (!token) {
    return { ok: false, error: "Your table session expired. Scan the table QR again." };
  }

  const rate = await enforceGuestRateLimit(token, "order", 12, 60);
  if (!rate.ok) return rate;

  let placed: Awaited<ReturnType<typeof placeOrder>>;
  try {
    placed = await placeOrder(token, {
      items: parsed.data.items.map((item) => ({
        itemId: item.itemId,
        quantity: item.quantity,
        notes: item.notes,
      })),
      name: parsed.data.name,
      phone: parsed.data.phone,
      notes: parsed.data.notes || null,
    });
  } catch (error) {
    console.error("Place guest order failed", error);
    const message = error instanceof Error ? error.message : "";
    return { ok: false, error: friendlyDbError(message) };
  }

  if (!placed.ok) {
    return {
      ok: false,
      error:
        placed.error === "invalid_phone"
          ? "Enter a valid mobile number."
          : placed.error === "not_accepting_orders"
            ? "This venue has paused new orders. Please ask the team for help."
            : "We couldn't place your order. Please try again.",
    };
  }

  return {
    ok: true,
    order: {
      ok: true,
      order_id: placed.orderId,
      order_no: placed.orderNo,
      total: placed.total,
    },
  };
}

export async function requestGuestService(type: string): Promise<SimpleResult> {
  const parsed = serviceRequestSchema.safeParse(type);
  if (!parsed.success) {
    return { ok: false, error: "That request isn't available." };
  }

  const token = await getGuestToken();
  if (!token) {
    return { ok: false, error: "Your table session expired. Scan the table QR again." };
  }

  const rate = await enforceGuestRateLimit(token, "service", 20, 600);
  if (!rate.ok) return rate;

  let result: Awaited<ReturnType<typeof requestService>>;
  try {
    result = await requestService(token, parsed.data);
  } catch (error) {
    console.error("Guest service request failed", error);
    return { ok: false, error: "We couldn't send that request. Please try again." };
  }

  if (!result.ok) {
    return { ok: false, error: "We couldn't send that request. Please try again." };
  }

  return { ok: true };
}

export async function markGuestPaid(
  orderId: string,
  utr: string,
): Promise<SimpleResult> {
  const parsed = markPaidSchema.safeParse({ orderId, utr });
  if (!parsed.success) {
    return { ok: false, error: "That payment reference doesn't look right." };
  }

  const token = await getGuestToken();
  if (!token) {
    return { ok: false, error: "Your table session expired. Scan the table QR again." };
  }

  const rate = await enforceGuestRateLimit(token, "payment", 20, 600);
  if (!rate.ok) return rate;

  let result: Awaited<ReturnType<typeof markOrderPaid>>;
  try {
    result = await markOrderPaid(
      token,
      parsed.data.orderId,
      parsed.data.utr || null,
    );
  } catch (error) {
    console.error("Guest payment update failed", error);
    return { ok: false, error: "We couldn't record your payment. Please try again." };
  }

  if (!result.ok) {
    return { ok: false, error: "We couldn't record your payment. Please try again." };
  }

  return { ok: true };
}

export type SessionBillResult =
  | { ok: true; bill: SessionBill | null }
  | { ok: false; error: string };

export async function fetchSessionBill(): Promise<SessionBillResult> {
  const token = await getGuestToken();
  if (!token) {
    return { ok: false, error: "Your table session expired. Scan the table QR again." };
  }

  let bill: SessionBill | null;
  try {
    bill = await getSessionBill(token);
  } catch (error) {
    console.error("Guest bill fetch failed", error);
    return { ok: false, error: "We couldn't load your bill. Please try again." };
  }

  return { ok: true, bill };
}

export type GuestMessagesResult =
  | { ok: true; messages: GuestMessage[] }
  | { ok: false; error: string };

export async function fetchGuestMessages(): Promise<GuestMessagesResult> {
  const token = await getGuestToken();
  if (!token) {
    return {
      ok: false,
      error: "Your table session expired. Scan the table QR again.",
    };
  }

  let messages: GuestMessage[];
  try {
    messages = await getGuestMessages(token);
  } catch (error) {
    console.error("Guest chat fetch failed", error);
    return {
      ok: false,
      error: "We couldn't load the chat. Please try again.",
    };
  }

  return { ok: true, messages };
}

export type GuestMessageResult =
  | { ok: true; message: GuestMessage }
  | { ok: false; error: string };

export async function sendGuestMessage(body: string): Promise<GuestMessageResult> {
  const parsed = guestMessageSchema.safeParse({ body });
  if (!parsed.success) {
    return { ok: false, error: firstZodError(parsed.error) };
  }

  const token = await getGuestToken();
  if (!token) {
    return {
      ok: false,
      error: "Your table session expired. Scan the table QR again.",
    };
  }

  const rate = await enforceGuestRateLimit(token, "message", 30, 60);
  if (!rate.ok) return rate;

  let message: GuestMessage | null;
  try {
    message = await sendChatMessage(token, parsed.data.body);
  } catch (error) {
    console.error("Guest chat send failed", error);
    return { ok: false, error: "We couldn't send that message. Please try again." };
  }

  if (!message) {
    return { ok: false, error: "We couldn't send that message. Please try again." };
  }

  return { ok: true, message };
}
