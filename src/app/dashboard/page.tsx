import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { getMyCards, getMyScanSeries } from "@/lib/card-service";
import { DeviceBreakdown, emptyDeviceCounts } from "@/components/device-breakdown";
import { ScanChart } from "@/components/scan-chart";
import { StatCard } from "@/components/stat-card";
import { OwnerCardRow } from "@/components/dashboard/owner-card-row";
import { CodeJumpForm } from "@/components/dashboard/code-jump-form";
import { BillingBanner } from "@/components/billing/billing-banner";
import { PaymentConfirmationRefresh } from "@/components/billing/payment-confirmation-refresh";
import { WorkspaceLinks } from "@/components/billing/workspace-links";
import { getWorkspaceBilling } from "@/lib/billing/workspace-service";
import { getBaseUrl } from "@/lib/app-url";
import {
  AlertIcon,
  ArrowRightIcon,
  ChartIcon,
  NfcIcon,
  PlusIcon,
  QrCodeIcon,
  SparkleIcon,
} from "@/components/icons";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { formatNumber } from "@/lib/format";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    welcome?: string;
    checkout?: string;
    preset?: string;
    target?: string;
    rule?: string;
    review?: string;
    name?: string;
    slug?: string;
  }>;
}) {
  const params = await searchParams;
  const { profile } = await requireProfile();

  const [cards, series, billing, baseUrl] = await Promise.all([
    getMyCards(profile.id),
    getMyScanSeries(profile.id, 30),
    getWorkspaceBilling(profile.id, profile.email),
    getBaseUrl(),
  ]);

  const queryPrefill = {
    preset: params.preset,
    target: params.target,
    rule: params.rule,
    review: params.review,
    name: params.name,
    slug: params.slug,
  };

  const totalScans = cards.reduce((sum, card) => sum + card.scan_total, 0);
  const last30 = cards.reduce((sum, card) => sum + card.scan_last_30_days, 0);
  const activeCards = cards.filter((card) => card.status === "active").length;

  const devices = emptyDeviceCounts();
  for (const card of cards) {
    devices.mobile += card.mobile_scans;
    devices.tablet += card.tablet_scans;
    devices.desktop += card.desktop_scans;
    devices.bot += card.bot_scans;
    devices.unknown += card.unknown_scans;
  }

  const chartData = series.map((point) => ({
    day: point.day,
    count: point.scan_count,
  }));

  return (
    <div className="container-page animate-rise pb-16 pt-8 sm:pt-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-coral">
            Owner dashboard
          </p>
          <h1 className="mt-2 font-display text-4xl leading-none text-ink sm:text-5xl">
            Your cards, at a glance.
          </h1>
          <p className="mt-2.5 text-sm text-ink/45">
            Signed in as {profile.email}. Every tap lands here.
          </p>
        </div>
        <Link href="/dashboard/claim" className={buttonClass("secondary", "sm")}>
          <PlusIcon className="h-4 w-4" />
          Claim a card
        </Link>
      </div>

      {params.error === "admin-only" && (
        <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-coral/20 bg-coral/[0.06] px-4 py-3 text-sm text-coral-deep">
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="leading-relaxed">
            That account doesn&apos;t have superadmin access. You&apos;re back in
            your owner dashboard.
          </p>
        </div>
      )}

      <BillingBanner
        billing={billing}
        autoOpen={params.checkout === "1"}
        queryPrefill={queryPrefill}
        welcome={params.welcome === "true"}
        customerEmail={profile.email}
      />
      <PaymentConfirmationRefresh active={params.welcome === "true"} />

      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total scans"
          value={totalScans}
          detail="All time, all cards"
          icon={<ChartIcon className="h-4 w-4" />}
          accent="forest"
        />
        <StatCard
          label="Last 30 days"
          value={last30}
          detail="Recent tap activity"
          icon={<ChartIcon className="h-4 w-4" />}
          accent="coral"
        />
        <StatCard
          label="Active cards"
          value={activeCards}
          detail={`${cards.length} ${cards.length === 1 ? "card" : "cards"} total`}
          icon={<NfcIcon className="h-4 w-4" />}
          accent="lime"
        />
        <StatCard
          label="Mobile share"
          value={
            totalScans > 0
              ? `${Math.round((devices.mobile / totalScans) * 100)}%`
              : "—"
          }
          detail="Most taps happen on phones"
          icon={<QrCodeIcon className="h-4 w-4" />}
        />
      </div>

      <WorkspaceLinks links={billing.links} baseUrl={baseUrl} />

      {cards.length === 0 ? (
        <div className="mt-8 grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
          <div className="relative overflow-hidden rounded-[2rem] border border-ink/10 bg-paper/85 p-6 shadow-soft sm:p-9">
            <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-lime/30 blur-3xl" />
            <span className="relative grid h-12 w-12 place-items-center rounded-2xl bg-forest text-lime">
              <SparkleIcon className="h-5 w-5" />
            </span>
            <h2 className="relative mt-5 max-w-md text-balance font-display text-3xl leading-tight text-ink">
              Your first tap starts with a card.
            </h2>
            <p className="relative mt-3 max-w-md text-sm leading-relaxed text-ink/50">
              Unclaimed TapLink cards are free to claim. Scan the QR code on the
              card or enter its code below — we&apos;ll walk you through signing
              in and claiming it.
            </p>
            <div className="relative mt-6 max-w-md">
              <CodeJumpForm />
            </div>

            <div className="relative mt-7 grid gap-2.5 sm:grid-cols-3">
              {[
                { icon: <QrCodeIcon className="h-4 w-4" />, label: "Scan the QR" },
                { icon: <NfcIcon className="h-4 w-4" />, label: "Or tap the card" },
                { icon: <ArrowRightIcon className="h-4 w-4" />, label: "Claim it here" },
              ].map((step, index) => (
                <div
                  key={step.label}
                  className="rounded-2xl border border-ink/10 bg-cream/50 p-3"
                >
                  <span className="text-forest">{step.icon}</span>
                  <p className="mt-2 text-xs font-semibold text-ink/60">
                    <span className="mr-1 font-mono text-[0.6rem] text-ink/25">
                      0{index + 1}
                    </span>
                    {step.label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className={cardClass + " flex flex-col justify-center p-6 sm:p-8"}>
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.16em] text-ink/35">
              How claiming works
            </p>
            <div className="mt-5 space-y-5">
              {[
                {
                  title: "Cards are pre-made",
                  body: "A superadmin generates the code and prints the QR/NFC card.",
                },
                {
                  title: "You claim it once",
                  body: "Visiting an unassigned card signs it to your account.",
                },
                {
                  title: "Then point it anywhere",
                  body: "Google review, WhatsApp, Instagram, menu — and change it anytime.",
                },
              ].map((item) => (
                <div key={item.title} className="flex gap-3">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-coral" />
                  <div>
                    <p className="text-sm font-bold text-ink/70">{item.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink/40">
                      {item.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <Link
              href="/dashboard/claim"
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-coral"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              Have a code? Claim another
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
            <div className={cardClass + " p-5 sm:p-6"}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl text-ink">
                    Scan activity
                  </h2>
                  <p className="mt-0.5 text-xs text-ink/40">
                    {formatNumber(last30)} scans in the last 30 days
                  </p>
                </div>
                <span className="grid h-9 w-9 place-items-center rounded-2xl bg-forest/10 text-forest">
                  <ChartIcon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-5">
                <ScanChart data={chartData} />
              </div>
            </div>

            <div className={cardClass + " p-5 sm:p-6"}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl text-ink">Devices</h2>
                  <p className="mt-0.5 text-xs text-ink/40">
                    Where your taps happen
                  </p>
                </div>
              </div>
              <div className="mt-6">
                <DeviceBreakdown counts={devices} />
              </div>
            </div>
          </div>

          <div className="mt-8">
            <div className="mb-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <h2 className="font-display text-3xl text-ink">Your cards</h2>
                <p className="mt-0.5 text-xs text-ink/40">
                  {cards.length} {cards.length === 1 ? "card" : "cards"} · click
                  one to change its destination
                </p>
              </div>
              <Link
                href="/dashboard/claim"
                className={buttonClass("secondary", "sm")}
              >
                <PlusIcon className="h-4 w-4" />
                Claim another
              </Link>
            </div>

            <div className="space-y-2.5">
              {cards.map((card) => (
                <OwnerCardRow key={card.id} card={card} />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
