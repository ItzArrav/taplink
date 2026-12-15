import Link from "next/link";
import { CheckCircleIcon } from "@/components/icons";
import { PricingModal } from "@/components/billing/PricingModal";
import { buttonClass } from "@/components/ui/styles";
import { PLAN_DEFINITIONS, formatInr } from "@/lib/billing/plans";
import type { BillingSnapshot } from "@/types/billing";

function statusStyles(status: string | undefined) {
  switch (status) {
    case "active":
      return "text-forest";
    case "trialing":
      return "text-[#8a6100]";
    case "past_due":
      return "text-coral-deep";
    case "paused":
      return "text-coral-deep";
    default:
      return "text-ink/50";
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
        <div className="flex items-start gap-3 rounded-lg border border-forest/20 bg-forest/[0.05] px-4 py-3">
          <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-forest" />
          <div>
            <p className="text-sm font-medium text-forest">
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

      <div className="ticket rounded-2xl">
        <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-xs text-ink/40">
                Billing &amp; workspace
              </span>
              <span
                className={`stamp ${statusStyles(status)}`}
              >
                {status.replace("_", " ")}
              </span>
            </div>

            <h2 className="mt-3 text-2xl leading-tight text-ink sm:text-[1.75rem]">
              {plan.name} plan
              <span className="ml-2 text-base font-normal text-ink/45">
                {formatInr(
                  subscription?.billing_cycle === "monthly"
                    ? plan.monthlyPrice
                    : plan.annualPrice,
                )}
                /{subscription?.billing_cycle === "monthly" ? "mo" : "yr"}
              </span>
            </h2>

            <p className="mt-2 max-w-md text-xs leading-relaxed text-ink/55">
              {prefillReady
                ? "Your customized demo is ready. Choose a plan and it will become your first live dynamic link after payment."
                : subscription?.status === "active"
                  ? `Renews ${periodEnd ?? "automatically"}. Update or cancel from Razorpay anytime — links stay intact.`
                  : "Start your subscription to keep links live. Paused plans show a branded fallback, never a broken page."}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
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
              <Link href="/demo" className={buttonClass("secondary", "sm")}>
                Open demo
              </Link>
            </div>
          </div>

          <div className="grid gap-px overflow-hidden rounded-lg border border-ink/10 bg-ink/10 sm:grid-cols-3 lg:grid-cols-1">
            <div className="bg-paper px-4 py-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-ink/45">Dynamic links</span>
                <span className="font-mono text-[0.7rem] tabular-nums text-ink/55">
                  {used} / {linkLimit}
                </span>
              </div>
              <div className="mt-2.5 h-1 overflow-hidden rounded-sm bg-ink/10">
                <div
                  className="h-full bg-forest"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>

            <div className="flex items-baseline justify-between bg-paper px-4 py-3.5">
              <span className="text-xs text-ink/45">Total taps</span>
              <span className="font-mono text-sm tabular-nums text-ink">
                {billing.links.reduce((sum, link) => sum + link.tap_count, 0)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 bg-paper px-4 py-3.5">
              <span className="text-xs text-ink/45">
                {subscription?.status === "active" ? "Renews" : "Plan status"}
              </span>
              <span className="truncate text-xs font-medium text-ink">
                {subscription?.status === "active"
                  ? (periodEnd ?? "Active")
                  : subscription?.status === "paused"
                    ? "Paused"
                    : "Not charged yet"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
