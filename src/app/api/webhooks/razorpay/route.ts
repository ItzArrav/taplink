import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  addBillingCycle,
  getRazorpayWebhookSecret,
  unixSecondsToDate,
  verifyRazorpayWebhookSignature,
} from "@/lib/billing/razorpay";
import { isBillingCycle, isPlanTier, planLinkLimit } from "@/lib/billing/plans";
import {
  findSubscriptionForWebhook,
  provisionFirstLinkIfNeeded,
} from "@/lib/billing/workspace-service";
import type { BillingCycle, PlanTier } from "@/types/billing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RazorpayEntity = Record<string, unknown>;

type RazorpayWebhookBody = {
  event?: string;
  created_at?: number;
  payload?: {
    subscription?: { entity?: RazorpayEntity };
    payment?: { entity?: RazorpayEntity };
  };
};

const ACTIVE_EVENTS = new Set([
  "subscription.authenticated",
  "subscription.charged",
]);

const PAUSED_EVENTS = new Set([
  "subscription.halted",
  "subscription.cancelled",
  "subscription.paused",
]);

function json(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function stringValue(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function notesFrom(entity: RazorpayEntity | undefined): Record<string, string> {
  const raw = entity?.notes;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

  const notes: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === "string" || typeof value === "number") {
      notes[key] = String(value);
    }
  }
  return notes;
}

function planFromNotes(
  notes: Record<string, string>,
  fallback: PlanTier,
): PlanTier {
  return isPlanTier(notes.plan_tier) ? notes.plan_tier : fallback;
}

function cycleFromNotes(
  notes: Record<string, string>,
  fallback: BillingCycle,
): BillingCycle {
  return isBillingCycle(notes.billing_cycle)
    ? notes.billing_cycle
    : fallback;
}

function subscriptionPeriodEnd(
  subscription: RazorpayEntity | undefined,
  cycle: BillingCycle,
  now: Date,
): Date {
  const currentEnd =
    unixSecondsToDate(subscription?.current_end) ??
    unixSecondsToDate(subscription?.charge_at);
  return currentEnd ?? addBillingCycle(now, cycle);
}

export async function POST(request: NextRequest) {
  const secret = getRazorpayWebhookSecret();
  if (!secret) {
    console.error("RAZORPAY_WEBHOOK_SECRET is not configured");
    return json(
      { ok: false, error: "webhook_not_configured" },
      503,
    );
  }

  const rawBody = await request.text();
  if (!rawBody || rawBody.length > 1_000_000) {
    return json({ ok: false, error: "invalid_body" }, 400);
  }

  const signature = request.headers.get("x-razorpay-signature");
  if (!verifyRazorpayWebhookSignature(rawBody, signature, secret)) {
    return json({ ok: false, error: "invalid_signature" }, 401);
  }

  let body: RazorpayWebhookBody;
  try {
    const parsed = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return json({ ok: false, error: "invalid_payload" }, 400);
    }
    body = parsed as RazorpayWebhookBody;
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }

  const eventName = stringValue(body.event);
  if (!eventName) {
    return json({ ok: false, error: "missing_event" }, 400);
  }

  const subscriptionEntity = body.payload?.subscription?.entity;
  const paymentEntity = body.payload?.payment?.entity;
  const notes = notesFrom(subscriptionEntity);
  const razorpaySubscriptionId = stringValue(subscriptionEntity?.id);
  const workspaceId = stringValue(notes.workspace_id);

  const headerEventId = request.headers.get("x-razorpay-event-id")?.trim();
  const bodyHash = createHash("sha256").update(rawBody, "utf8").digest("hex");
  const eventId = `${eventName}:${(headerEventId || bodyHash).slice(0, 180)}`;

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        // The unique event row is the idempotency lock. If Razorpay retries the
        // same delivery, the insert fails and the whole transaction is skipped.
        await tx.billingEvent.create({
          data: {
            id: eventId,
            eventType: eventName,
            payload: body as unknown as Prisma.InputJsonValue,
          },
        });

        const subscription = await findSubscriptionForWebhook(
          tx,
          razorpaySubscriptionId,
          workspaceId,
        );

        if (!subscription) {
          console.warn("Razorpay webhook has no matching subscription", {
            event: eventName,
            razorpaySubscriptionId,
            workspaceId,
          });
          return {
            handled: false,
            reason: "subscription_not_found",
          };
        }

        if (ACTIVE_EVENTS.has(eventName)) {
          const planTier = planFromNotes(notes, subscription.planTier);
          const billingCycle = cycleFromNotes(
            notes,
            subscription.billingCycle,
          );
          const customerId =
            stringValue(subscriptionEntity?.customer_id) ??
            stringValue(paymentEntity?.customer_id);
          const now = new Date();

          const updated = await tx.subscription.update({
            where: { id: subscription.id },
            data: {
              status: "active",
              planTier,
              billingCycle,
              linkLimit: planLinkLimit(planTier),
              currentPeriodEnd: subscriptionPeriodEnd(
                subscriptionEntity,
                billingCycle,
                now,
              ),
              razorpaySubscriptionId:
                razorpaySubscriptionId ?? subscription.razorpaySubscriptionId,
              razorpayCustomerId:
                customerId ?? subscription.razorpayCustomerId,
            },
          });

          const provisioned = await provisionFirstLinkIfNeeded(tx, updated);

          return {
            handled: true,
            status: "active",
            planTier,
            linkLimit: updated.linkLimit,
            provisionedSlug: provisioned?.slug ?? null,
          };
        }

        if (PAUSED_EVENTS.has(eventName)) {
          await tx.subscription.update({
            where: { id: subscription.id },
            data: { status: "paused" },
          });

          return {
            handled: true,
            status: "paused",
            linksPreserved: true,
          };
        }

        return { handled: true, status: "ignored_event" };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    return json({ ok: true, event: eventName, ...result });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return json({
        ok: true,
        event: eventName,
        handled: false,
        duplicate: true,
      });
    }

    console.error("Razorpay webhook processing failed", {
      event: eventName,
      error,
    });
    return json({ ok: false, error: "processing_failed" }, 500);
  }
}
