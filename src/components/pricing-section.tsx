"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRightIcon, CheckIcon, LockIcon } from "@/components/icons";
import { Reveal } from "@/components/ui/reveal";
import { buttonClass } from "@/components/ui/styles";
import { PLAN_LIST, formatInr, planSavingsPercent } from "@/lib/billing/plans";
import { cn } from "@/lib/cn";

type Cycle = "monthly" | "annual";

const EXTRAS = [
  {
    label: "Hardware",
    price: "From ₹149",
    detail:
      "NFC cards, table standees and keychains, programmed before dispatch.",
    cta: "Shop hardware",
    href: "/shop",
  },
  {
    label: "Card renewal",
    price: "₹50 / year",
    detail:
      "Per card after the two-year license included with every TapLink card.",
    cta: "Included with every card",
  },
  {
    label: "Reseller portal",
    price: "Monthly fee",
    detail:
      "For print shops and agencies issuing cards for their own clients.",
    cta: "Reseller program",
    href: "/reseller",
  },
  {
    label: "Enterprise white-label",
    price: "One-time + AMC",
    detail: "Branded deployment with your domain, plus annual support.",
    cta: "Available on request",
  },
];

export function PricingSection() {
  const [cycle, setCycle] = useState<Cycle>("monthly");
  const maxAnnualSaving = Math.max(
    ...PLAN_LIST.map((plan) => planSavingsPercent(plan.tier)),
  );

  return (
    <section id="pricing" className="scroll-mt-24 py-20 sm:py-24 lg:py-28">
      <div className="container-page">
        <Reveal>
          <div className="flex flex-col gap-7 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-xs text-ink/40">Pricing</p>
              <h2 className="mt-3 max-w-xl text-balance text-3xl leading-tight text-ink sm:text-4xl">
                Plans and prices.
              </h2>
              <p className="mt-4 max-w-md text-pretty text-sm leading-relaxed text-ink/55">
                Start with the card you already have. Upgrade when the queue
                grows. Cancel anytime; your links are never deleted.
              </p>
            </div>

            <div className="flex flex-col items-start gap-2.5 sm:items-end">
              <div
                className="flex rounded-lg border border-ink/10 bg-paper p-1"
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
                      "inline-flex min-h-10 items-center justify-center rounded-md px-4 py-1.5 text-[13px] font-medium capitalize transition",
                      cycle === option
                        ? "bg-forest-deep text-cream"
                        : "text-ink/60 hover:text-ink",
                    )}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <span className="text-xs text-ink/45">
                Save up to {maxAnnualSaving}% with annual billing
              </span>
            </div>
          </div>
        </Reveal>

        {/* The menu board: three plans in one panel, not three floating boxes */}
        <div className="mt-9 overflow-hidden rounded-2xl border border-ink/10 bg-paper">
          <div className="grid divide-y divide-ink/10 lg:grid-cols-3 lg:divide-x lg:divide-y-0">
            {PLAN_LIST.map((plan, index) => {
              const price =
                cycle === "annual" ? plan.annualPrice : plan.monthlyPrice;
              return (
                <Reveal key={plan.tier} delay={index * 70} className="h-full">
                  <div
                    className={cn(
                      "relative flex h-full flex-col p-6 sm:p-8",
                      plan.highlight && "bg-cream/60",
                    )}
                  >
                    {plan.highlight && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-1 bg-brass"
                      />
                    )}

                    <div className="flex items-start justify-between gap-3">
                      <p className="text-[0.95rem] font-medium text-ink">
                        {plan.name}
                      </p>
                      {plan.highlight && (
                        <span className="stamp text-forest">Most popular</span>
                      )}
                    </div>
                    <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-ink/55">
                      {plan.tagline}
                    </p>

                    <div className="mt-7 flex items-baseline gap-1.5">
                      <span className="text-[2.6rem] font-medium leading-none tracking-[-0.04em] text-ink tabular-nums">
                        {formatInr(price)}
                      </span>
                      <span className="text-sm text-ink/50">
                        /{cycle === "annual" ? "year" : "month"}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-ink/45">
                      {cycle === "annual"
                        ? `≈ ${formatInr(plan.monthlyEquivalent)}/month, billed yearly`
                        : "Billed monthly. Switch or cancel whenever you like."}
                    </p>

                    <div className="tear-line my-6" />

                    <ul className="space-y-2.5">
                      {plan.features.map((feature) => (
                        <li
                          key={feature}
                          className="flex items-start gap-2.5 text-sm leading-relaxed text-ink/70"
                        >
                          <CheckIcon className="mt-1 h-3.5 w-3.5 shrink-0 text-forest" />
                          {feature}
                        </li>
                      ))}
                    </ul>

                    <div className="mt-auto flex flex-col items-start gap-2 pt-8">
                      <Link
                        href="/login?next=/dashboard"
                        className={buttonClass(
                          plan.highlight ? "primary" : "secondary",
                          "md",
                          "w-full",
                        )}
                      >
                        Choose {plan.name}
                        <ArrowRightIcon className="arrow-step h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>

        <div className="mt-10">
          <p className="font-mono text-xs text-ink/40">Also part of TapLink</p>
          <h3 className="mt-2 text-xl font-medium text-ink">
            Hardware, renewals, resellers and enterprise.
          </h3>
          <div className="mt-4 grid gap-px overflow-hidden rounded-xl border border-ink/10 bg-ink/10 sm:grid-cols-2 lg:grid-cols-4">
            {EXTRAS.map((item) => (
              <div
                key={item.label}
                className="flex flex-col bg-paper p-5"
              >
                <p className="text-[13px] text-ink/50">{item.label}</p>
                <p className="mt-2 text-lg font-medium text-ink">{item.price}</p>
                <p className="mt-1 flex-1 text-xs leading-relaxed text-ink/50">
                  {item.detail}
                </p>
                {item.href ? (
                  <Link
                    href={item.href}
                    className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-forest transition hover:text-forest-deep"
                  >
                    {item.cta}
                    <ArrowRightIcon className="arrow-step h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <p className="mt-3 text-[13px] text-ink/45">{item.cta}</p>
                )}
              </div>
            ))}
          </div>
        </div>

        <Reveal delay={120}>
          <div className="mt-5 flex flex-col gap-2 text-xs text-ink/50 sm:flex-row sm:items-center sm:justify-between">
            <span className="inline-flex items-center gap-1.5">
              <LockIcon className="h-3.5 w-3.5" />
              Secured by Razorpay · cards &amp; netbanking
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
