"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRightIcon,
  CheckIcon,
  LockIcon,
  QrCodeIcon,
  SparkleIcon,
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
        <SparkleIcon className="h-4 w-4" />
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
            className="max-h-[92dvh] w-full max-w-4xl overflow-y-auto overscroll-contain rounded-t-[2rem] border border-ink/10 bg-paper p-5 shadow-lift sm:rounded-[2rem] sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[0.65rem] font-bold uppercase tracking-[0.18em] text-coral">
                  Simple pricing
                </p>
                <h2
                  id="pricing-title"
                  className="mt-1.5 font-display text-3xl leading-none text-ink sm:text-4xl"
                >
                  Go live in one checkout.
                </h2>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-ink/50">
                  UPI AutoPay and cards supported. Your demo setup is carried into
                  the workspace automatically after payment.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={Boolean(pendingTier)}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-ink/10 text-lg text-ink/45 transition hover:bg-ink/5 hover:text-ink disabled:opacity-40"
                aria-label="Close pricing"
              >
                ×
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-cream/50 p-2">
              <div className="flex rounded-full bg-white/70 p-1">
                {(["monthly", "annual"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setCycle(option)}
                    className={cn(
                      "rounded-full px-4 py-1.5 text-xs font-bold capitalize transition",
                      cycle === option
                        ? "bg-ink text-cream shadow-sm"
                        : "text-ink/45 hover:text-ink",
                    )}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-lime/70 px-3 py-1.5 text-[0.65rem] font-extrabold uppercase tracking-[0.1em] text-forest-deep">
                <CheckIcon className="h-3 w-3" />
                Save up to {maxAnnualSaving}% on annual
              </span>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {PLAN_LIST.map((plan) => {
                const price =
                  cycle === "annual" ? plan.annualPrice : plan.monthlyPrice;
                const isCurrent = currentTier === plan.tier;
                return (
                  <div
                    key={plan.tier}
                    className={cn(
                      "relative flex flex-col rounded-[1.5rem] border p-4 sm:p-5",
                      plan.highlight
                        ? "border-forest-deep bg-forest-deep text-cream"
                        : "border-ink/10 bg-white/55 text-ink",
                    )}
                  >
                    {plan.highlight && (
                      <span className="absolute right-4 top-4 rounded-full bg-lime px-2.5 py-1 text-[0.58rem] font-extrabold uppercase tracking-[0.1em] text-forest-deep">
                        Most popular
                      </span>
                    )}
                    <p
                      className={cn(
                        "text-[0.62rem] font-bold uppercase tracking-[0.16em]",
                        plan.highlight ? "text-lime/70" : "text-coral",
                      )}
                    >
                      {plan.name}
                    </p>
                    <div className="mt-2 flex items-end gap-1.5">
                      <span className="font-display text-4xl leading-none">
                        {formatInr(price)}
                      </span>
                      <span
                        className={cn(
                          "pb-0.5 text-xs font-semibold",
                          plan.highlight ? "text-cream/45" : "text-ink/35",
                        )}
                      >
                        /{cycle === "annual" ? "year" : "month"}
                      </span>
                    </div>
                    {cycle === "annual" && (
                      <p
                        className={cn(
                          "mt-1 text-[0.68rem]",
                          plan.highlight ? "text-cream/45" : "text-ink/35",
                        )}
                      >
                        ≈ {formatInr(plan.monthlyEquivalent)}/month, billed yearly
                      </p>
                    )}
                    <p
                      className={cn(
                        "mt-2 text-xs leading-relaxed",
                        plan.highlight ? "text-cream/55" : "text-ink/45",
                      )}
                    >
                      {plan.tagline}
                    </p>
                    <ul className="mt-4 space-y-2">
                      {plan.features.map((feature) => (
                        <li
                          key={feature}
                          className={cn(
                            "flex items-start gap-2 text-xs",
                            plan.highlight ? "text-cream/70" : "text-ink/60",
                          )}
                        >
                          <span
                            className={cn(
                              "mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full",
                              plan.highlight
                                ? "bg-lime/15 text-lime"
                                : "bg-forest/10 text-forest",
                            )}
                          >
                            <CheckIcon className="h-2.5 w-2.5" />
                          </span>
                          {feature}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() => startCheckout(plan.tier)}
                      disabled={Boolean(pendingTier) || isCurrent}
                      className={buttonClass(
                        plan.highlight ? "lime" : "primary",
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

            <div className="mt-5 flex flex-col items-center justify-between gap-3 border-t border-ink/10 pt-4 text-[0.65rem] text-ink/35 sm:flex-row">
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
