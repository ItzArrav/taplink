import Link from "next/link";
import {
  AlertIcon,
  CheckCircleIcon,
  ChartIcon,
  LinkIcon,
  SparkleIcon,
} from "@/components/icons";
import { PricingModal } from "@/components/billing/PricingModal";
import { buttonClass } from "@/components/ui/styles";
import { PLAN_DEFINITIONS, formatInr } from "@/lib/billing/plans";
import type { BillingSnapshot } from "@/types/billing";

function statusStyles(status: string | undefined) {
  switch (status) {
    case "active":
      return "bg-forest/10 text-forest";
    case "trialing":
      return "bg-amber-400/15 text-amber-700";
    case "past_due":
      return "bg-coral/10 text-coral-deep";
    case "paused":
      return "bg-coral/10 text-coral-deep";
    default:
      return "bg-sand/70 text-ink/55";
  }
}

function formatDate(value: string | null) {
  if (!value) return null;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function BillingBanner({
  billing,
  autoOpen,
  queryPrefill,
  welcome,
  customerEmail,
}: {
  billing: BillingSnapshot;
  autoOpen: boolean;
  queryPrefill: {
    preset?: string;
    target?: string;
    rule?: string;
    review?: string;
    name?: string;
    slug?: string;
  };
  welcome: boolean;
  customerEmail?: string;
}) {
  const subscription = billing.subscription;
  const plan = subscription
    ? PLAN_DEFINITIONS[subscription.plan_tier]
    : PLAN_DEFINITIONS.starter;
  const linkLimit = subscription?.link_limit ?? plan.linkLimit;
  const used = billing.links.length;
  const percent = Math.min(100, Math.round((used / linkLimit) * 100));
  const periodEnd = formatDate(subscription?.current_period_end ?? null);
  const status = subscription?.status ?? "trialing";
  const prefillReady = Boolean(queryPrefill.preset);

  return (
    <section className="mt-6 space-y-3">
      {welcome && (
        <div className="flex items-start gap-3 rounded-2xl border border-forest/20 bg-forest/[0.06] px-4 py-3">
          <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-forest" />
          <div>
            <p className="text-sm font-bold text-forest">
              Payment received — your workspace is live.
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-forest/70">
              {billing.links.length > 0
                ? "Your first dynamic link was created from the demo setup."
                : "Razorpay is confirming the subscription. Your demo link will appear here automatically."}
            </p>
          </div>
        </div>
      )}

      <div className="relative overflow-hidden rounded-[1.75rem] border border-ink/10 bg-forest-deep text-cream shadow-soft">
        <div className="pointer-events-none absolute inset-0 bg-dot-grid-light opacity-25" />
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-lime/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-coral/15 blur-3xl" />

        <div className="relative grid gap-5 p-5 sm:p-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-lime/70">
                Billing & workspace
              </span>
              <span
                className={`rounded-full px-2.5 py-1 text-[0.58rem] font-extrabold uppercase tracking-[0.1em] ${statusStyles(status)}`}
              >
                {status.replace("_", " ")}
              </span>
            </div>

            <h2 className="mt-2.5 font-display text-2xl leading-tight sm:text-3xl">
              {plan.name} plan
              <span className="ml-2 text-base font-normal text-cream/45">
                {formatInr(
                  subscription?.billing_cycle === "monthly"
                    ? plan.monthlyPrice
                    : plan.annualPrice,
                )}
                /{subscription?.billing_cycle === "monthly" ? "mo" : "yr"}
              </span>
            </h2>

            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-cream/50">
              {prefillReady
                ? "Your customized demo is ready. Choose a plan and it will become your first live dynamic link after payment."
                : subscription?.status === "active"
                  ? `Renews ${periodEnd ?? "automatically"}. Update or cancel from Razorpay anytime — links stay intact.`
                  : "Start your subscription to keep links live. Paused plans show a branded fallback, never a broken page."}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <PricingModal
                triggerLabel={
                  subscription?.status === "active"
                    ? "Change plan"
                    : prefillReady
                      ? "Claim & go live"
                      : "Choose a plan"
                }
                triggerVariant="lime"
                autoOpen={autoOpen}
                customerEmail={customerEmail}
                currentTier={
                  subscription?.status === "active"
                    ? subscription.plan_tier
                    : null
                }
                queryPrefill={queryPrefill}
              />
              <Link
                href="/demo"
                className={buttonClass(
                  "dark-outline",
                  "sm",
                  "border-cream/20 text-cream/70 hover:bg-cream/10",
                )}
              >
                <SparkleIcon className="h-3.5 w-3.5" />
                Open demo
              </Link>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-1">
            <div className="rounded-2xl border border-cream/10 bg-cream/[0.06] p-3.5">
              <div className="flex items-center justify-between text-cream/45">
                <span className="text-[0.58rem] font-bold uppercase tracking-[0.12em]">
                  Dynamic links
                </span>
                <LinkIcon className="h-3.5 w-3.5" />
              </div>
              <p className="mt-1.5 text-lg font-bold text-cream">
                {used} <span className="text-sm font-normal text-cream/35">/ {linkLimit}</span>
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-cream/10">
                <div
                  className="h-full rounded-full bg-lime"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-cream/10 bg-cream/[0.06] p-3.5">
              <div className="flex items-center justify-between text-cream/45">
                <span className="text-[0.58rem] font-bold uppercase tracking-[0.12em]">
                  Total taps
                </span>
                <ChartIcon className="h-3.5 w-3.5" />
              </div>
              <p className="mt-1.5 text-lg font-bold text-cream">
                {billing.links.reduce((sum, link) => sum + link.tap_count, 0)}
              </p>
            </div>

            <div className="rounded-2xl border border-cream/10 bg-cream/[0.06] p-3.5">
              <div className="flex items-center justify-between text-cream/45">
                <span className="text-[0.58rem] font-bold uppercase tracking-[0.12em]">
                  {subscription?.status === "active" ? "Renews" : "Plan status"}
                </span>
                <AlertIcon className="h-3.5 w-3.5" />
              </div>
              <p className="mt-1.5 truncate text-sm font-bold text-cream">
                {subscription?.status === "active"
                  ? (periodEnd ?? "Active")
                  : subscription?.status === "paused"
                    ? "Paused"
                    : "Not charged yet"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
