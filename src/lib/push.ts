import "server-only";

import webpush from "web-push";
import { prisma } from "@/lib/db";

export type PushPayload = {
  title: string;
  body: string;
  url: string;
  tag: string;
};

function vapidKeys() {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return null;
  return {
    publicKey,
    privateKey,
    subject:
      process.env.VAPID_SUBJECT?.trim() || "mailto:no-reply@taplink.app",
  };
}

export function isPushConfigured() {
  return vapidKeys() !== null;
}

export function getVapidPublicKey() {
  return vapidKeys()?.publicKey ?? null;
}

function configure() {
  const keys = vapidKeys();
  if (!keys) return null;
  webpush.setVapidDetails(keys.subject, keys.publicKey, keys.privateKey);
  return keys;
}

export async function sendOrderPush(orderId: string, payload: PushPayload) {
  if (!configure()) {
    return { sent: 0, removed: 0, skipped: "vapid_not_configured" as const };
  }

  const subscriptions = await prisma.pushSubscription.findMany({
    where: { orderId },
  });
  let sent = 0;
  let removed = 0;

  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          },
          JSON.stringify(payload),
        );
        sent += 1;
        await prisma.pushSubscription
          .update({
            where: { id: subscription.id },
            data: { lastUsedAt: new Date() },
          })
          .catch(() => {});
      } catch (error) {
        const statusCode =
          typeof error === "object" && error && "statusCode" in error
            ? Number((error as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          removed += 1;
          await prisma.pushSubscription
            .delete({ where: { id: subscription.id } })
            .catch(() => {});
        } else {
          console.error("Push delivery failed", { orderId, statusCode });
        }
      }
    }),
  );

  return { sent, removed };
}

export async function pushOrderStatus(orderId: string, status: string) {
  if (status !== "preparing" && status !== "ready") return null;
  if (!isPushConfigured()) return null;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      orderNo: true,
      trackToken: true,
      table: { select: { name: true } },
      venue: { select: { name: true } },
    },
  });
  if (!order?.trackToken) return null;

  const payload: PushPayload =
    status === "preparing"
      ? {
          title: `Order #${order.orderNo} is being prepared`,
          body: `${order.venue.name} · ${order.table.name}. We'll tell you when it's ready.`,
          url: `/order/${order.trackToken}`,
          tag: `order-${order.orderNo}-preparing`,
        }
      : {
          title: `Order #${order.orderNo} is ready`,
          body: `${order.venue.name} · ${order.table.name}. Your waiter is bringing it over.`,
          url: `/order/${order.trackToken}`,
          tag: `order-${order.orderNo}-ready`,
        };

  return sendOrderPush(orderId, payload);
}
