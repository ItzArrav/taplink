import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import type { BillingCycle, PlanTier } from "@/types/billing";

const PLAN_ENV_KEYS: Record<PlanTier, Record<BillingCycle, string>> = {
  starter: {
    monthly: "RAZORPAY_PLAN_STARTER_MONTHLY",
    annual: "RAZORPAY_PLAN_STARTER_ANNUAL",
  },
  restaurant: {
    monthly: "RAZORPAY_PLAN_RESTAURANT_MONTHLY",
    annual: "RAZORPAY_PLAN_RESTAURANT_ANNUAL",
  },
  business: {
    monthly: "RAZORPAY_PLAN_BUSINESS_MONTHLY",
    annual: "RAZORPAY_PLAN_BUSINESS_ANNUAL",
  },
};

export class BillingConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BillingConfigError";
  }
}

export function getRazorpayKeyId(): string | null {
  return process.env.RAZORPAY_KEY_ID?.trim() || null;
}

export function getRazorpayKeySecret(): string | null {
  return process.env.RAZORPAY_KEY_SECRET?.trim() || null;
}

export function getRazorpayWebhookSecret(): string | null {
  return process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || null;
}

export function isRazorpayConfigured(): boolean {
  return Boolean(getRazorpayKeyId() && getRazorpayKeySecret());
}

export function getRazorpayPlanId(
  tier: PlanTier,
  cycle: BillingCycle,
): string {
  const envKey = PLAN_ENV_KEYS[tier][cycle];
  const value = process.env[envKey]?.trim();
  if (!value) {
    throw new BillingConfigError(
      `Razorpay plan is not configured. Set ${envKey} to the plan_id created in the Razorpay dashboard.`,
    );
  }
  return value;
}

export function createRazorpayClient(): Razorpay {
  const key_id = getRazorpayKeyId();
  const key_secret = getRazorpayKeySecret();
  if (!key_id || !key_secret) {
    throw new BillingConfigError(
      "Razorpay checkout is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.",
    );
  }
  return new Razorpay({ key_id, key_secret });
}

/**
 * Razorpay signs the exact raw request body. Compare the hex digests without
 * leaking timing information, and reject missing or malformed signatures.
 */
export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string | null,
  secret: string,
): boolean {
  if (!signature) return false;

  const expected = createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");
  const received = signature.trim().toLowerCase();

  if (expected.length !== received.length) return false;

  try {
    return timingSafeEqual(
      Buffer.from(expected, "utf8"),
      Buffer.from(received, "utf8"),
    );
  } catch {
    return false;
  }
}

/** Razorpay requires a finite number of billing cycles. */
export function totalCountForCycle(cycle: BillingCycle): number {
  return cycle === "annual" ? 10 : 120;
}

export function unixSecondsToDate(value: unknown): Date | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return new Date(value * 1000);
}

export function addBillingCycle(
  from: Date,
  cycle: BillingCycle,
): Date {
  const next = new Date(from);
  if (cycle === "annual") {
    next.setUTCFullYear(next.getUTCFullYear() + 1);
  } else {
    next.setUTCMonth(next.getUTCMonth() + 1);
  }
  return next;
}
