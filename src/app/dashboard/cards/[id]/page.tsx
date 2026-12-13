import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { buildShortUrl, getBaseUrl } from "@/lib/app-url";
import { LinkForm } from "@/app/dashboard/cards/[id]/link-form";
import { QrPanel } from "@/components/qr-panel";
import { DeviceBreakdown } from "@/components/device-breakdown";
import { LinkTypeMark, StatusBadge } from "@/components/ui/badges";
import { StatCard } from "@/components/stat-card";
import {
  AlertIcon,
  ArrowUpRightIcon,
  CheckCircleIcon,
  ChartIcon,
  ChevronLeftIcon,
  GoogleIcon,
  NfcIcon,
  QrCodeIcon,
} from "@/components/icons";
import { cardClass, buttonClass } from "@/components/ui/styles";
import { formatDate } from "@/lib/format";
import { LINK_TYPE_META } from "@/lib/links";
import { cardIdSchema } from "@/lib/validation";
import type { DeviceCounts } from "@/components/device-breakdown";
import type { MyCardRow } from "@/types/database";

export const metadata: Metadata = {
  title: "Manage card",
  robots: { index: false, follow: false },
};

export default async function CardDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ claimed?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const { user } = await requireProfile();

  // Malformed ids can never match a card, so 404 before hitting the database.
  if (!cardIdSchema.safeParse(id).success) {
    notFound();
  }

  const record = await prisma.card.findUnique({
    where: { id },
    include: {
      scans: {
        select: { scannedAt: true, deviceType: true },
      },
    },
  });

  // Only the signed-in owner may manage the card.
  if (!record || record.ownerId !== user.id) {
    notFound();
  }

  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const scans = record.scans;

  const card: MyCardRow = {
    id: record.id,
    code: record.code,
    card_number: record.cardNumber,
    status: record.status as MyCardRow["status"],
    link_type: record.linkType as MyCardRow["link_type"],
    destination_url: record.destinationUrl,
    label: record.label,
    vcard_data: record.vcardData ?? null,
    hub_data: record.hubData ?? null,
    created_at: record.createdAt.toISOString(),
    scan_total: scans.length,
    scan_last_30_days: scans.filter(
      (scan) => scan.scannedAt.getTime() >= thirtyDaysAgo,
    ).length,
    mobile_scans: scans.filter((scan) => scan.deviceType === "mobile").length,
    tablet_scans: scans.filter((scan) => scan.deviceType === "tablet").length,
    desktop_scans: scans.filter((scan) => scan.deviceType === "desktop").length,
    bot_scans: scans.filter((scan) => scan.deviceType === "bot").length,
    unknown_scans: scans.filter((scan) => scan.deviceType === "unknown").length,
  };

  const baseUrl = await getBaseUrl();
  const shortUrl = buildShortUrl(baseUrl, card.code);
  const devices: DeviceCounts = {
    mobile: card.mobile_scans,
    tablet: card.tablet_scans,
    desktop: card.desktop_scans,
    bot: card.bot_scans,
    unknown: card.unknown_scans,
  };
  const justClaimed = query.claimed === "1";
  const isProfile =
    card.link_type === "vcard" || card.link_type === "hub";
  const needsDestination =
    card.status === "active" && !isProfile && !card.destination_url;
  const linkLabel = card.link_type
    ? LINK_TYPE_META[card.link_type].label
    : "Destination";

  return (
    <div className="container-page pb-16 pt-7 sm:pt-9">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1 text-xs font-bold text-ink/40 transition hover:text-ink"
      >
        <ChevronLeftIcon className="h-3.5 w-3.5" />
        Back to dashboard
      </Link>

      {justClaimed && (
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-forest/20 bg-forest/[0.06] px-4 py-3 text-sm text-forest">
          <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="leading-relaxed">
            This card is yours. Choose where the first tap should go below.
          </p>
        </div>
      )}

      {needsDestination && !justClaimed && (
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-coral/20 bg-coral/[0.06] px-4 py-3 text-sm text-coral-deep">
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="leading-relaxed">
            This card doesn&apos;t have a destination yet. Choose one below and
            save it to make the card live.
          </p>
        </div>
      )}

      <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="flex items-start gap-3.5">
          <LinkTypeMark linkType={card.link_type} className="h-12 w-12 rounded-2xl" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-3xl leading-none text-ink sm:text-4xl">
                {card.label || "Your TapLink card"}
              </h1>
              <StatusBadge status={card.status} />
            </div>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink/40">
              <span className="font-mono text-ink/55">/c/{card.code}</span>
              <span>·</span>
              <span>{linkLabel}</span>
              <span>·</span>
              <span>Added {formatDate(card.created_at)}</span>
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/c/${card.code}`}
            target="_blank"
            rel="noreferrer"
            className={buttonClass("secondary", "sm")}
          >
            Open live card
            <ArrowUpRightIcon className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="mt-7 grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="space-y-4">
          <div className={cardClass + " p-5 sm:p-7"}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[0.66rem] font-bold uppercase tracking-[0.14em] text-coral">
                  The important part
                </p>
                <h2 className="mt-1 font-display text-2xl text-ink sm:text-3xl">
                  Where should this tap go?
                </h2>
              </div>
              <span className="hidden h-10 w-10 place-items-center rounded-2xl bg-forest/10 text-forest sm:grid">
                <NfcIcon className="h-5 w-5" />
              </span>
            </div>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink/45">
              Pick a destination type, fill in the details, and save. The card in
              your hand never has to change.
            </p>

            <div className="mt-6">
              {card.status === "disabled" ? (
                <div className="rounded-2xl border border-coral/20 bg-coral/[0.05] p-5 text-sm text-coral-deep">
                  <p className="font-bold">This card is disabled.</p>
                  <p className="mt-1.5 text-xs leading-relaxed">
                    Disabled cards don&apos;t redirect. Ask a TapLink superadmin
                    to re-enable it before editing the destination.
                  </p>
                </div>
              ) : (
                <LinkForm card={card} />
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label="Total scans"
              value={card.scan_total}
              detail="All time"
              icon={<ChartIcon className="h-4 w-4" />}
              accent="forest"
            />
            <StatCard
              label="Last 30 days"
              value={card.scan_last_30_days}
              detail="Recent taps"
              icon={<GoogleIcon className="h-4 w-4" />}
              accent="coral"
            />
            <StatCard
              label="Live status"
              value={
                card.status === "active" && card.destination_url
                  ? "Live"
                  : card.status === "disabled"
                    ? "Off"
                    : "Setup"
              }
              detail={
                card.destination_url
                  ? "Destination configured"
                  : "Needs a destination"
              }
              icon={<QrCodeIcon className="h-4 w-4" />}
              accent="lime"
            />
          </div>

          <div className={cardClass + " p-5 sm:p-6"}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl text-ink">
                Devices that tap
              </h2>
              <span className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-ink/30">
                All time
              </span>
            </div>
            <div className="mt-5">
              <DeviceBreakdown counts={devices} />
            </div>
          </div>
        </div>

        <aside className="space-y-4">
          <div className={cardClass + " p-5 sm:p-6"}>
            <h2 className="font-display text-2xl text-ink">Scan or share</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink/40">
              This is the permanent link on your NFC chip and QR code.
            </p>
            <div className="mt-5">
              <QrPanel
                cardId={card.id}
                code={card.code}
                cardNumber={card.card_number}
                shortUrl={shortUrl}
              />
            </div>
          </div>

          <div className={cardClass + " p-5 sm:p-6"}>
            <p className="text-[0.64rem] font-bold uppercase tracking-[0.14em] text-ink/35">
              Good to know
            </p>
            <ul className="mt-4 space-y-3">
              {[
                {
                  icon: <NfcIcon className="h-4 w-4" />,
                  text: "Works with NFC taps and QR scans alike.",
                },
                {
                  icon: <CheckCircleIcon className="h-4 w-4" />,
                  text: "302 redirects mean changes are never cached.",
                },
                {
                  icon: <ChartIcon className="h-4 w-4" />,
                  text: "Scans are logged after the redirect, so guests aren't kept waiting.",
                },
              ].map((item) => (
                <li
                  key={item.text}
                  className="flex gap-2.5 text-xs leading-relaxed text-ink/45"
                >
                  <span className="mt-0.5 shrink-0 text-forest">{item.icon}</span>
                  {item.text}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-3xl border border-dashed border-ink/15 p-5">
            <p className="text-[0.64rem] font-bold uppercase tracking-[0.14em] text-ink/30">
              Card code
            </p>
            <p className="mt-1 font-mono text-sm font-semibold text-ink/55">
              {card.code}
            </p>
            <p className="mt-2 text-[0.68rem] leading-relaxed text-ink/35">
              Share this code with support if you ever need help with this
              physical card.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
