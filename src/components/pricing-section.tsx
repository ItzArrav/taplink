"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRightIcon,
  CheckIcon,
  LockIcon,
  SparkleIcon,
} from "@/components/icons";
import { CountUp } from "@/components/ui/count-up";
import { Reveal } from "@/components/ui/reveal";
import { buttonClass } from "@/components/ui/styles";
import { PLAN_LIST, formatInr, planSavingsPercent } from "@/lib/billing/plans";
import { cn } from "@/lib/cn";

type Cycle = "monthly" | "annual";

export function PricingSection() {
  const [cycle, setCycle] = useState<Cycle>("monthly");
  const maxAnnualSaving = Math.max(
    ...PLAN_LIST.map((plan) => planSavingsPercent(plan.tier)),
  );

  return (
    <section id="pricing" className="scroll-mt-24 pb-20 sm:pb-28">
      <div className="container-page">
        <Reveal>
          <div className="flex flex-col gap-7 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-coral">
                Simple pricing
              </p>
              <h2 className="mt-3 max-w-xl text-balance text-4xl leading-[1.02] text-ink">
                One small price for every tap.
              </h2>
              <p className="mt-4 max-w-md text-pretty text-sm leading-relaxed text-ink/60">
                Start with the card you already have. Upgrade when the queue
                grows. Cancel anytime — your links are never deleted.
              </p>
            </div>

            <div className="flex flex-col items-start gap-3 sm:items-end">
              <div
                className="flex rounded-full border border-ink/10 bg-white/70 p-1"
                role="group"
                aria-label="Billing cycle"
              >
                {(["monthly", "annual"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setCycle(option)}
                    aria-pressed={cycle === option}
                    className={cn(
                      "rounded-full px-4 py-1.5 text-xs font-bold capitalize transition",
                      cycle === option
                        ? "bg-ink text-cream shadow-sm"
                        : "text-ink/60 hover:text-ink",
                    )}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <span className="inline-flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-[0.09em] text-forest">
                <SparkleIcon className="h-3.5 w-3.5" />
                Save up to {maxAnnualSaving}% with annual billing
              </span>
            </div>
          </div>
        </Reveal>

        <div className="mt-9 grid gap-4 lg:grid-cols-3">
          {PLAN_LIST.map((plan, index) => {
            const price =
              cycle === "annual" ? plan.annualPrice : plan.monthlyPrice;
            return (
              <Reveal key={plan.tier} delay={index * 90}>
                <div
                  className={cn(
                    "relative flex h-full flex-col overflow-hidden rounded-[2rem] border p-6 sm:p-8",
                    plan.highlight
                      ? "border-forest-deep bg-forest-deep text-cream shadow-lift"
                      : "border-ink/10 bg-white/60 text-ink shadow-[0_18px_50px_-40px_rgba(24,36,28,0.45)]",
                  )}
                >
                  {plan.highlight && (
                    <>
                      <div className="pointer-events-none absolute inset-0 bg-dot-grid-light opacity-20" />
                      <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-lime/15 blur-3xl" />
                    </>
                  )}

                  <div className="relative flex items-start justify-between gap-4">
                    <div>
                      <p
                        className={cn(
                          "text-[0.64rem] font-bold uppercase tracking-[0.16em]",
                          plan.highlight ? "text-lime/70" : "text-coral",
                        )}
                      >
                        {plan.name}
                      </p>
                      <p
                        className={cn(
                          "mt-2 max-w-xs text-pretty text-sm leading-relaxed",
                          plan.highlight ? "text-cream/70" : "text-ink/60",
                        )}
                      >
                        {plan.tagline}
                      </p>
                    </div>
                    {plan.highlight && (
                      <span className="shrink-0 rounded-full bg-lime px-2.5 py-1 text-[0.58rem] font-extrabold uppercase tracking-[0.1em] text-forest-deep">
                        Most popular
                      </span>
                    )}
                  </div>

                  <div className="relative mt-6 flex items-end gap-2">
                    <span className="font-display text-5xl leading-none tracking-tight">
                      <CountUp key={cycle} value={price} prefix="₹" />
                    </span>
                    <span
                      className={cn(
                        "pb-1 text-xs font-semibold",
                        plan.highlight ? "text-cream/60" : "text-ink/50",
                      )}
                    >
                      /{cycle === "annual" ? "year" : "month"}
                    </span>
                  </div>
                  <p
                    className={cn(
                      "relative mt-1.5 text-[0.7rem]",
                      plan.highlight ? "text-cream/60" : "text-ink/50",
                    )}
                  >
                    {cycle === "annual"
                      ? `≈ ${formatInr(plan.monthlyEquivalent)}/month, billed yearly`
                      : "Billed monthly. Switch or cancel whenever you like."}
                  </p>

                  <ul className="relative mt-6 space-y-2.5">
                    {plan.features.map((feature) => (
                      <li
                        key={feature}
                        className={cn(
                          "flex items-start gap-2.5 text-sm",
                          plan.highlight ? "text-cream/75" : "text-ink/65",
                        )}
                      >
                        <span
                          className={cn(
                            "mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full",
                            plan.highlight
                              ? "bg-lime/15 text-lime"
                              : "bg-forest/10 text-forest",
                          )}
                        >
                          <CheckIcon className="h-3 w-3" />
                        </span>
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <div className="relative mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <Link
                      href="/login?next=/dashboard"
                      className={buttonClass(
                        plan.highlight ? "lime" : "primary",
                        "md",
                        "w-full sm:w-auto",
                      )}
                    >
                      Get started with {plan.name}
                      <ArrowRightIcon className="h-4 w-4" />
                    </Link>
                    <Link
                      href="/demo"
                      className={cn(
                        "inline-flex items-center justify-center py-2 text-center text-xs font-semibold underline-offset-4 transition hover:underline sm:text-left",
                        plan.highlight
                          ? "text-cream/65 hover:text-cream"
                          : "text-ink/60 hover:text-ink",
                      )}
                    >
                      Try the live demo
                    </Link>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>

        <Reveal delay={120}>
          <div className="mt-5 flex flex-col gap-2 rounded-2xl border border-ink/10 bg-white/45 px-4 py-3 text-[0.68rem] text-ink/60 sm:flex-row sm:items-center sm:justify-between">
            <span className="inline-flex items-center gap-1.5">
              <LockIcon className="h-3.5 w-3.5" />
              Secured by Razorpay · UPI AutoPay, cards &amp; netbanking
            </span>
            <span>
              Prices in INR. Every plan includes unlimited scans and redirects.
            </span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
