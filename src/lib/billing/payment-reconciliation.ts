import "server-only";

import { prisma } from "@/lib/db";
import {
  createRazorpayClient,
  isRazorpayConfigured,
  unixSecondsToDate,
} from "@/lib/billing/razorpay";
import { notifyOps } from "@/lib/ops-alerts";

type RazorpayPayment = {
  id: string;
  status: string;
  order_id?: string | null;
  subscription_id?: string | null;
  amount: number;
};

type RazorpaySubscription = {
  id: string;
  status: string;
  current_end?: number | null;
};

type RazorpayClientLike = {
  payments: {
    all(query: {
      from: number;
      to: number;
      count: number;
    }): Promise<{ items?: RazorpayPayment[] }>;
  };
  subscriptions: {
    fetch(id: string): Promise<RazorpaySubscription>;
  };
};

function mapSubscriptionStatus(status: string) {
  switch (status) {
    case "active":
    case "authenticated":
      return "active";
    case "pending":
    case "created":
      return "trialing";
    case "halted":
    case "paused":
      return "paused";
    default:
      return "cancelled";
  }
}

async function recordIssue(
  entityType: string,
  entityId: string,
  issue: string,
  details: Record<string, unknown>,
) {
  await prisma.paymentReconciliationIssue.upsert({
    where: {
      provider_entityType_entityId_issue: {
        provider: "razorpay",
        entityType,
        entityId,
        issue,
      },
    },
    create: {
      provider: "razorpay",
      entityType,
      entityId,
      issue,
      details: details as import("@prisma/client").Prisma.InputJsonValue,
    },
    update: {
      details: details as import("@prisma/client").Prisma.InputJsonValue,
    },
  });
}

export async function runPaymentReconciliation(now = new Date()) {
  if (!isRazorpayConfigured()) {
    return { ok: true as const, skipped: "razorpay_not_configured" as const };
  }

  const client = createRazorpayClient() as unknown as RazorpayClientLike;
  const cursorKey = "razorpay_payments";
  const cursor = await prisma.paymentReconciliationCursor.findUnique({
    where: { key: cursorKey },
  });
  const since = cursor?.cursorAt ?? new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const issues: string[] = [];

  const paymentsResponse = await client.payments.all({
    from: Math.floor(since.getTime() / 1000),
    to: Math.floor(now.getTime() / 1000),
    count: 100,
  });
  const payments = paymentsResponse.items ?? [];

  for (const payment of payments) {
    if (payment.status !== "captured") continue;

    if (payment.order_id) {
      const order = await prisma.hardwareOrder.findUnique({
        where: { razorpayOrderId: payment.order_id },
        select: { id: true, orderNo: true, paymentStatus: true, total: true },
      });
      if (!order) {
        issues.push(`payment:${payment.id}:unknown_order`);
        await recordIssue("payment", payment.id, "unknown_hardware_order", {
          razorpayOrderId: payment.order_id,
          amount: payment.amount,
        });
        continue;
      }
      if (order.paymentStatus !== "paid") {
        issues.push(`payment:${payment.id}:order_not_marked_paid`);
        await recordIssue("payment", payment.id, "hardware_order_not_paid", {
          orderId: order.id,
          orderNo: order.orderNo,
          razorpayOrderId: payment.order_id,
        });
      }
      if (Math.round(Number(order.total) * 100) !== payment.amount) {
        issues.push(`payment:${payment.id}:amount_mismatch`);
        await recordIssue("payment", payment.id, "amount_mismatch", {
          orderId: order.id,
          expectedPaise: Math.round(Number(order.total) * 100),
          actualPaise: payment.amount,
        });
      }
      continue;
    }

    if (payment.subscription_id) {
      const subscription = await prisma.subscription.findUnique({
        where: { razorpaySubscriptionId: payment.subscription_id },
        select: { id: true, status: true },
      });
      if (!subscription) {
        issues.push(`payment:${payment.id}:unknown_subscription`);
        await recordIssue("payment", payment.id, "unknown_subscription", {
          razorpaySubscriptionId: payment.subscription_id,
          amount: payment.amount,
        });
      }
      continue;
    }

    issues.push(`payment:${payment.id}:unmatched_payment`);
    await recordIssue("payment", payment.id, "unmatched_payment", {
      amount: payment.amount,
      method: "unknown",
    });
  }

  const subscriptions = await prisma.subscription.findMany({
    where: { razorpaySubscriptionId: { not: null } },
    select: {
      id: true,
      status: true,
      razorpaySubscriptionId: true,
      currentPeriodEnd: true,
    },
    take: 200,
  });

  for (const subscription of subscriptions) {
    if (!subscription.razorpaySubscriptionId) continue;
    try {
      const remote = await client.subscriptions.fetch(
        subscription.razorpaySubscriptionId,
      );
      const expectedStatus = mapSubscriptionStatus(remote.status);
      if (expectedStatus !== subscription.status) {
        issues.push(`subscription:${subscription.id}:status_mismatch`);
        await recordIssue("subscription", subscription.id, "status_mismatch", {
          dbStatus: subscription.status,
          razorpayStatus: remote.status,
          expectedStatus,
        });
      }
      const remoteEnd = unixSecondsToDate(remote.current_end);
      if (
        remoteEnd &&
        (!subscription.currentPeriodEnd ||
          Math.abs(
            remoteEnd.getTime() - subscription.currentPeriodEnd.getTime(),
          ) >
            60 * 60 * 1000)
      ) {
        issues.push(`subscription:${subscription.id}:period_mismatch`);
        await recordIssue("subscription", subscription.id, "period_mismatch", {
          dbPeriodEnd: subscription.currentPeriodEnd?.toISOString() ?? null,
          razorpayPeriodEnd: remoteEnd.toISOString(),
        });
      }
    } catch (error) {
      issues.push(`subscription:${subscription.id}:fetch_failed`);
      await recordIssue("subscription", subscription.id, "fetch_failed", {
        message: error instanceof Error ? error.message : "unknown",
      });
    }
  }

  await prisma.paymentReconciliationCursor.upsert({
    where: { key: cursorKey },
    create: { key: cursorKey, cursorAt: now },
    update: { cursorAt: now },
  });

  if (issues.length > 0) {
    await notifyOps("payment_reconciliation", {
      issues: issues.length,
      samples: issues.slice(0, 10),
      runAt: now.toISOString(),
    });
  }

  return {
    ok: true as const,
    scannedPayments: payments.length,
    scannedSubscriptions: subscriptions.length,
    issues: issues.length,
  };
}
