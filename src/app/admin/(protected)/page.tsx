import Link from "next/link";
import { requireAdminProfile } from "@/lib/auth";
import { adminOverview } from "@/lib/admin-service";
import { prisma } from "@/lib/db";
import { ScanChart } from "@/components/scan-chart";
import { DeviceBreakdown, emptyDeviceCounts } from "@/components/device-breakdown";
import { StatCard } from "@/components/stat-card";
import { CardStatus, type DeviceType } from "@/types/database";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  ChartIcon,
  DownloadIcon,
  NfcIcon,
  PlusIcon,
  QrCodeIcon,
} from "@/components/icons";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

const DEVICE_KEYS: DeviceType[] = [
  "mobile",
  "tablet",
  "desktop",
  "bot",
  "unknown",
];

export default async function AdminOverviewPage() {
  await requireAdminProfile();

  const [overview, restaurantCount, tableCount, dynamicQrCount] =
    await Promise.all([
      adminOverview(),
      prisma.venue.count(),
      prisma.venueTable.count(),
      prisma.card.count({ where: { qrCategory: { not: null } } }),
    ]);

  const devices = emptyDeviceCounts();
  for (const key of DEVICE_KEYS) {
    devices[key] = overview.devices?.[key] ?? 0;
  }

  const chartData = overview.series.map((point) => ({
    day: point.day,
    count: point.count,
  }));
  const topMax = Math.max(
    ...overview.top_cards.map((card) => card.scan_count),
    1,
  );

  return (
    <div>
      <div>
        <p className="font-mono text-xs text-ink/40">
          QR &amp; Menu Suite · {formatDate(new Date())}
        </p>
        <h1 className="mt-2 text-3xl leading-tight text-ink sm:text-4xl">
          Main Dashboard
        </h1>
        <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-ink/50">
          Select a module to manage restaurant QR menus and orders, or generate
          bulk dynamic QR codes.
        </p>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="ticket flex flex-col rounded-2xl p-5 sm:p-6">
          <span className="grid h-10 w-10 place-items-center rounded-lg border border-ink/10 text-forest">
            <NfcIcon className="h-4 w-4" />
          </span>
          <h2 className="mt-4 text-xl font-medium text-ink">Menu Card</h2>
          <p className="mt-2 flex-1 max-w-lg text-sm leading-relaxed text-ink/55">
            Register restaurants, build their menu, generate table-wise QR
            codes, provision owner panels and receive live customer orders.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-4">
            <span className="font-mono text-xs text-ink/45">
              {restaurantCount} restaurants · {tableCount} table QRs
            </span>
            <Link
              href="/admin/restaurants"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-forest transition hover:text-forest-deep"
            >
              Open Menu Card
              <ArrowRightIcon className="arrow-step h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="ticket flex flex-col rounded-2xl p-5 sm:p-6">
          <span className="grid h-10 w-10 place-items-center rounded-lg border border-ink/10 text-forest">
            <QrCodeIcon className="h-4 w-4" />
          </span>
          <h2 className="mt-4 text-xl font-medium text-ink">Dynamic QR</h2>
          <p className="mt-2 flex-1 max-w-lg text-sm leading-relaxed text-ink/55">
            Generate bulk dynamic QR codes for WhatsApp, Google Review, Contact,
            Virtual Card, Social Links and All-in-One Links with numbered codes
            and end-user editing.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-4">
            <span className="font-mono text-xs text-ink/45">
              {dynamicQrCount} dynamic QRs generated
            </span>
            <Link
              href="/admin/qr"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-forest transition hover:text-forest-deep"
            >
              Open Dynamic QR
              <ArrowRightIcon className="arrow-step h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      <div className="mt-10 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs text-ink/40">Fleet overview</p>
          <h2 className="mt-1 text-2xl font-medium text-ink">Operations</h2>
          <p className="mt-1 text-sm text-ink/45">
            {formatNumber(overview.scans_today)} scans today ·{" "}
            {formatNumber(overview.total_cards)} cards in the fleet
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/api/admin/cards/export"
            className={buttonClass("secondary", "sm")}
          >
            <DownloadIcon className="h-3.5 w-3.5" />
            Export CSV
          </Link>
          <Link
            href="/admin/cards/generate"
            className={buttonClass("primary", "sm")}
          >
            <PlusIcon className="h-4 w-4" />
            Generate cards
          </Link>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total scans"
          value={overview.total_scans}
          detail={`${formatNumber(overview.scans_last_30_days)} in the last 30 days`}
          icon={<ChartIcon className="h-4 w-4" />}
          accent="forest"
        />
        <StatCard
          label="Active cards"
          value={overview.active_cards}
          detail={`${formatNumber(overview.disabled_cards)} disabled`}
          icon={<NfcIcon className="h-4 w-4" />}
          accent="lime"
        />
        <StatCard
          label="Unassigned"
          value={overview.unassigned_cards}
          detail="Ready to be claimed"
          icon={<QrCodeIcon className="h-4 w-4" />}
          accent="coral"
        />
        <StatCard
          label="Total cards"
          value={overview.total_cards}
          detail="Generated all time"
          icon={<QrCodeIcon className="h-4 w-4" />}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        <div className={cardClass + " p-5 sm:p-6"}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className=" text-2xl text-ink">
                Scans over time
              </h2>
              <p className="mt-0.5 text-xs text-ink/40">
                All cards · last 30 days
              </p>
            </div>
            <span className="rounded-full bg-forest/10 px-3 py-1.5 text-[0.7rem] font-semibold text-forest">
              {formatNumber(overview.scans_last_30_days)} scans
            </span>
          </div>
          <div className="mt-5">
            <ScanChart data={chartData} />
          </div>
        </div>

        <div className={cardClass + " p-5 sm:p-6"}>
          <h2 className=" text-2xl text-ink">Devices</h2>
          <p className="mt-0.5 text-xs text-ink/40">All time, all cards</p>
          <div className="mt-6">
            <DeviceBreakdown counts={devices} />
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        <div className={cardClass + " p-5 sm:p-6"}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className=" text-2xl text-ink">
                Most-scanned cards
              </h2>
              <p className="mt-0.5 text-xs text-ink/40">
                The taps doing the heavy lifting
              </p>
            </div>
            <Link
              href="/admin/cards"
              className="inline-flex items-center gap-1 text-xs font-semibold text-forest hover:gap-2"
            >
              All cards
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
          </div>

          {overview.top_cards.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-dashed border-ink/15 p-6 text-center">
              <p className="text-sm font-semibold text-ink/45">
                No scans recorded yet.
              </p>
              <p className="mt-1 text-xs text-ink/35">
                Print a card and take it for a walk.
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {overview.top_cards.map((card, index) => (
                <Link
                  key={card.id}
                  href={`/admin/cards/${card.id}`}
                  className="group block"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="w-4 font-mono text-[0.7rem] text-ink/25">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="font-mono text-xs font-semibold text-ink/60">
                        /c/{card.code}
                      </span>
                      <span className="truncate text-xs text-ink/35">
                        {card.label || "Untitled"}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-ink/70">
                      {formatNumber(card.scan_count)}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/[0.06]">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        index === 0 ? "bg-coral" : "bg-forest/70",
                      )}
                      style={{
                        width: `${Math.max(3, (card.scan_count / topMax) * 100)}%`,
                      }}
                    />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className={cardClass + " p-5 sm:p-6"}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className=" text-2xl text-ink">Fleet status</h2>
              <p className="mt-0.5 text-xs text-ink/40">
                Physical cards by state
              </p>
            </div>
            <QrCodeIcon className="h-5 w-5 text-ink/25" />
          </div>

          <div className="mt-6 space-y-3">
            {(
              [
                {
                  status: "active" as CardStatus,
                  label: "Active",
                  count: overview.active_cards,
                  color: "bg-forest",
                },
                {
                  status: "unassigned" as CardStatus,
                  label: "Unassigned",
                  count: overview.unassigned_cards,
                  color: "bg-sand",
                },
                {
                  status: "disabled" as CardStatus,
                  label: "Disabled",
                  count: overview.disabled_cards,
                  color: "bg-coral",
                },
              ] as const
            ).map((row) => (
              <Link
                key={row.status}
                href={`/admin/cards?status=${row.status}`}
                className="group flex items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-cream/35 px-4 py-3 transition hover:border-forest/20 hover:bg-cream/60"
              >
                <span className="flex items-center gap-2.5 text-xs font-semibold text-ink/60">
                  <span className={cn("h-2 w-2 rounded-full", row.color)} />
                  {row.label}
                </span>
                <span className="flex items-center gap-2 text-sm font-semibold tabular-nums text-ink/75">
                  {formatNumber(row.count)}
                  <ArrowUpRightIcon className="h-3.5 w-3.5 text-ink/20 transition group-hover:text-coral" />
                </span>
              </Link>
            ))}
          </div>

          <div className="mt-5 rounded-2xl bg-forest-deep p-4 text-cream">
            <p className="text-[0.7rem] font-semibold text-cream/35">
              Quick action
            </p>
            <p className="mt-1 text-sm font-semibold text-cream/85">
              Need a new batch for a cafe?
            </p>
            <Link
              href="/admin/cards/generate"
              className={buttonClass("lime", "sm", "mt-3 w-full")}
            >
              Generate cards
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
