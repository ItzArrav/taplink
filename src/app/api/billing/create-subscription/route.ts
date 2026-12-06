import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getAuthUser } from "@/lib/auth";
import {
  createRazorpayClient,
  getRazorpayKeyId,
  getRazorpayPlanId,
  totalCountForCycle,
  BillingConfigError,
} from "@/lib/billing/razorpay";
import { planPrice } from "@/lib/billing/plans";
import {
  getOrCreateWorkspace,
  upsertSubscriptionFromCheckout,
} from "@/lib/billing/workspace-service";
import { demoConfigSchema } from "@/lib/demo/schema";
import { checkRateLimit } from "@/lib/rate-limit";
import { BILLING_CYCLES, PLAN_TIERS } from "@/types/billing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSubscriptionSchema = z.object({
  planTier: z.enum(PLAN_TIERS),
  billingCycle: z.enum(BILLING_CYCLES),
  prefillDemoConfig: demoConfigSchema.nullish(),
});

function json(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return json({ ok: false, error: "unauthenticated" }, 401);
  }

  const rate = await checkRateLimit(`billing:${user.id}`, {
    limit: 10,
    windowSeconds: 60,
    prefix: "billing",
  });
  if (!rate.success) {
    return json(
      { ok: false, error: "rate_limited" },
      429,
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }

  const parsed = createSubscriptionSchema.safeParse(payload);
  if (!parsed.success) {
    return json(
      {
        ok: false,
        error: "invalid_request",
        details: parsed.error.issues.map((issue) => issue.message),
      },
      400,
    );
  }

  const { planTier, billingCycle, prefillDemoConfig } = parsed.data;

  try {
    const workspace = await getOrCreateWorkspace(user.id, user.email);

    if (
      workspace.subscription?.status === "active" &&
      workspace.subscription.currentPeriodEnd &&
      workspace.subscription.currentPeriodEnd > new Date()
    ) {
      return json(
        {
          ok: false,
          error: "already_subscribed",
          message:
            "This workspace already has an active subscription. Manage the plan from the billing portal.",
        },
        409,
      );
    }

    const planId = getRazorpayPlanId(planTier, billingCycle);
    const keyId = getRazorpayKeyId();
    if (!keyId) {
      throw new BillingConfigError("RAZORPAY_KEY_ID is not configured.");
    }

    const client = createRazorpayClient();
    const subscription = await client.subscriptions.create({
      plan_id: planId,
      total_count: totalCountForCycle(billingCycle),
      quantity: 1,
      customer_notify: 1,
      notes: {
        user_id: user.id,
        workspace_id: workspace.id,
        plan_tier: planTier,
        billing_cycle: billingCycle,
        prefill_demo: prefillDemoConfig ? "1" : "0",
      },
    });

    await upsertSubscriptionFromCheckout({
      workspaceId: workspace.id,
      planTier,
      billingCycle,
      razorpaySubscriptionId: subscription.id,
      prefillDemoConfig: prefillDemoConfig ?? null,
    });

    return json({
      ok: true,
      subscriptionId: subscription.id,
      keyId,
      workspaceId: workspace.id,
      planTier,
      billingCycle,
      amount: planPrice(planTier, billingCycle),
      currency: "INR",
      prefill: Boolean(prefillDemoConfig),
    });
  } catch (error) {
    if (error instanceof BillingConfigError) {
      console.error("Billing configuration error", error.message);
      return json(
        { ok: false, error: "billing_not_configured", message: error.message },
        503,
      );
    }

    const razorpayError = error as {
      statusCode?: number;
      error?: { description?: string; reason?: string };
    };
    console.error("Razorpay subscription creation failed", {
      statusCode: razorpayError.statusCode,
      description: razorpayError.error?.description,
      reason: razorpayError.error?.reason,
    });

    return json(
      {
        ok: false,
        error: "checkout_failed",
        message:
          "We couldn't start Razorpay checkout. Please try again in a moment.",
      },
      502,
    );
  }
}
