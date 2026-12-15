"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRightIcon,
  CheckIcon,
  LockIcon,
  QrCodeIcon,
} from "@/components/icons";
import { buttonClass } from "@/components/ui/styles";
import {
  formatInr,
  PLAN_LIST,
  planSavingsPercent,
} from "@/lib/billing/plans";
import {
  buildDemoCheckoutHref,
  clearDemoConfig,
  demoConfigFromQuery,
  loadDemoConfig,
} from "@/lib/demo/state";
import { cn } from "@/lib/cn";
import type { BillingCycle, PlanTier } from "@/types/billing";
import type {
  RazorpayCheckoutOptions,
  RazorpayInstance,
} from "@/types/razorpay";

export type PricingQueryPrefill = {
  preset?: string;
  target?: string;
  rule?: string;
  review?: string;
  name?: string;
  slug?: string;
};

type PricingModalProps = {
  triggerLabel?: string;
  triggerVariant?: "primary" | "accent" | "secondary" | "lime";
  triggerClassName?: string;
  autoOpen?: boolean;
  customerEmail?: string;
  currentTier?: PlanTier | null;
  queryPrefill?: PricingQueryPrefill;
};

type CheckoutResponse = {
  ok?: boolean;
  subscriptionId?: string;
  keyId?: string;
  error?: string;
  message?: string;
};

let scriptPromise: Promise<boolean> | null = null;

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener("error", () => resolve(false));
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

  return scriptPromise;
}

export function PricingModal({
  triggerLabel = "Choose a plan",
  triggerVariant = "accent",
  triggerClassName,
  autoOpen = false,
  customerEmail,
  currentTier = null,
  queryPrefill,
}: PricingModalProps) {
  const router = useRouter();
  const [open, setOpen] = useState(autoOpen);
  const [cycle, setCycle] = useState<BillingCycle>("annual");
  const [pendingTier, setPendingTier] = useState<PlanTier | null>(null);
  const [error, setError] = useState<string | null>(null);
  const maxAnnualSaving = Math.max(
    ...PLAN_LIST.map((plan) => planSavingsPercent(plan.tier)),
  );

  const queryConfig = useMemo(
    () =>
      queryPrefill?.preset
        ? demoConfigFromQuery(queryPrefill)
        : null,
    [queryPrefill],
  );

  useEffect(() => {
    if (autoOpen) setOpen(true);
  }, [autoOpen]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !pendingTier) setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [open, pendingTier]);

  async function startCheckout(tier: PlanTier) {
    setError(null);
    setPendingTier(tier);

    try {
      const stored = loadDemoConfig();
      const prefillDemoConfig =
        queryConfig && stored && stored.preset === queryConfig.preset
          ? stored
          : queryConfig;

      const response = await fetch("/api/billing/create-subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planTier: tier,
          billingCycle: cycle,
          prefillDemoConfig,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as CheckoutResponse;

      if (response.status === 401) {
        router.push(
          prefillDemoConfig
            ? buildDemoCheckoutHref(prefillDemoConfig, false)
            : "/login?next=%2Fdashboard%3Fcheckout%3D1",
        );
        return;
      }

      if (!response.ok || !data.subscriptionId || !data.keyId) {
        throw new Error(
          data.message ??
            "We couldn't start checkout. Please try again in a moment.",
        );
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error(
          "Razorpay checkout could not load. Check your connection and try again.",
        );
      }

      const plan = PLAN_LIST.find((entry) => entry.tier === tier);

      const options: RazorpayCheckoutOptions = {
        key: data.keyId,
        subscription_id: data.subscriptionId,
        name: "TapLink",
        description: `${plan?.name ?? tier} plan · ${cycle === "annual" ? "annual" : "monthly"} billing`,
        handler: () => {
          clearDemoConfig();
          router.push("/dashboard?welcome=true");
          router.refresh();
        },
        prefill: customerEmail ? { email: customerEmail } : undefined,
        notes: {
          plan_tier: tier,
          billing_cycle: cycle,
        },
        theme: { color: "#1f5d43" },
        modal: {
          escape: !pendingTier,
          confirm_close: true,
          ondismiss: () => setPendingTier(null),
        },
      };

      const checkout = new window.Razorpay(options) as RazorpayInstance;
      checkout.on?.("payment.failed", () => {
        setPendingTier(null);
        setError(
          "The payment didn't go through. No charge was made — you can try another method.",
        );
      });
      checkout.open();
      setPendingTier(null);
    } catch (checkoutError) {
      setPendingTier(null);
      setError(
        checkoutError instanceof Error
          ? checkoutError.message
          : "Something went wrong. Please try again.",
      );
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={buttonClass(
          triggerVariant,
          "md",
          triggerClassName,
        )}
      >
        {triggerLabel}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 p-0 backdrop-blur-sm sm:items-center sm:p-5"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !pendingTier) {
              setOpen(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pricing-title"
            className="max-h-[92dvh] w-full max-w-4xl overflow-y-auto overscroll-contain rounded-t-2xl border border-ink/10 bg-paper p-5 shadow-sm sm:rounded-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-ink/40">Pricing</p>
                <h2
                  id="pricing-title"
                  className="mt-2 text-3xl leading-none text-ink sm:text-4xl"
                >
                  Go live in one checkout.
                </h2>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-ink/55">
                  UPI AutoPay and cards supported. Your demo setup is carried into
                  the workspace automatically after payment.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={Boolean(pendingTier)}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-ink/10 text-lg text-ink/45 transition hover:bg-ink/5 hover:text-ink disabled:opacity-40"
                aria-label="Close pricing"
              >
                ×
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex rounded-lg border border-ink/10 bg-cream/50 p-1" role="group" aria-label="Billing cycle">
                {(["monthly", "annual"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setCycle(option)}
                    aria-pressed={cycle === option}
                    className={cn(
                      "min-h-10 rounded-md px-4 py-1.5 text-[13px] font-medium capitalize transition",
                      cycle === option
                        ? "bg-forest-deep text-cream"
                        : "text-ink/55 hover:text-ink",
                    )}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <span className="inline-flex items-center gap-1.5 text-[0.72rem] text-ink/50">
                <CheckIcon className="h-3 w-3 text-forest" />
                Save up to {maxAnnualSaving}% on annual
              </span>
            </div>

            <div className="mt-4 grid gap-px overflow-hidden rounded-xl border border-ink/10 bg-ink/10 sm:grid-cols-3">
              {PLAN_LIST.map((plan) => {
                const price =
                  cycle === "annual" ? plan.annualPrice : plan.monthlyPrice;
                const isCurrent = currentTier === plan.tier;
                return (
                  <div
                    key={plan.tier}
                    className={cn(
                      "relative flex flex-col bg-paper p-4 text-ink sm:p-5",
                      plan.highlight && "bg-cream/60",
                    )}
                  >
                    {plan.highlight && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-1 bg-brass"
                      />
                    )}
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[0.95rem] font-medium text-ink">
                        {plan.name}
                      </p>
                      {plan.highlight && (
                        <span className="stamp text-forest">Most popular</span>
                      )}
                    </div>
                    <div className="mt-4 flex items-baseline gap-1.5">
                      <span className="text-[2.1rem] font-medium leading-none tracking-[-0.04em] tabular-nums">
                        {formatInr(price)}
                      </span>
                      <span className="text-xs text-ink/45">
                        /{cycle === "annual" ? "year" : "month"}
                      </span>
                    </div>
                    {cycle === "annual" && (
                      <p className="mt-1 text-xs text-ink/45">
                        ≈ {formatInr(plan.monthlyEquivalent)}/month, billed yearly
                      </p>
                    )}
                    <p className="mt-2 text-xs leading-relaxed text-ink/50">
                      {plan.tagline}
                    </p>
                    <ul className="mt-4 flex-1 space-y-2">
                      {plan.features.map((feature) => (
                        <li
                          key={feature}
                          className="flex items-start gap-2 text-xs leading-relaxed text-ink/65"
                        >
                          <CheckIcon className="mt-0.5 h-3 w-3 shrink-0 text-forest" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() => startCheckout(plan.tier)}
                      disabled={Boolean(pendingTier) || isCurrent}
                      className={buttonClass(
                        plan.highlight ? "primary" : "secondary",
                        "md",
                        "mt-5 w-full",
                      )}
                    >
                      {pendingTier === plan.tier
                        ? "Opening checkout…"
                        : isCurrent
                          ? "Current plan"
                          : `Choose ${plan.name}`}
                      {pendingTier !== plan.tier && !isCurrent && (
                        <ArrowRightIcon className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {error && (
              <div className="mt-4 rounded-2xl border border-coral/20 bg-coral/[0.06] px-4 py-3 text-xs leading-relaxed text-coral-deep">
                {error}
              </div>
            )}

            <div className="mt-5 flex flex-col items-center justify-between gap-3 border-t border-ink/10 pt-4 text-[0.72rem] text-ink/35 sm:flex-row">
              <span className="inline-flex items-center gap-1.5">
                <LockIcon className="h-3.5 w-3.5" />
                Secured by Razorpay · UPI AutoPay, cards & netbanking
              </span>
              <span className="inline-flex items-center gap-1.5">
                <QrCodeIcon className="h-3.5 w-3.5" />
                Cancel anytime. Links are never deleted.
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
