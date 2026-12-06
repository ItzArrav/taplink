import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminProfile } from "@/lib/auth";
import { adminCard } from "@/lib/admin-service";
import { buildShortUrl, getBaseUrl } from "@/lib/app-url";
import { AdminCardForm } from "@/app/admin/(protected)/cards/[id]/admin-card-form";
import { QrPanel } from "@/components/qr-panel";
import { DeviceBreakdown } from "@/components/device-breakdown";
import { LinkTypeMark, StatusBadge } from "@/components/ui/badges";
import { StatCard } from "@/components/stat-card";
import {
  ArrowUpRightIcon,
  ChartIcon,
  ChevronLeftIcon,
  NfcIcon,
  QrCodeIcon,
  ShieldIcon,
} from "@/components/icons";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { formatDate, formatDateTime } from "@/lib/format";
import { LINK_TYPE_META } from "@/lib/links";
import { cardIdSchema } from "@/lib/validation";
import type { DeviceCounts } from "@/components/device-breakdown";

export const metadata: Metadata = {
  title: "Manage card",
  robots: { index: false, follow: false },
};

export default async function AdminCardDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminProfile();

  const { id } = await params;
  const parsedId = cardIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const card = await adminCard(parsedId.data);
  if (!card) notFound();

  const baseUrl = await getBaseUrl();
  const shortUrl = buildShortUrl(baseUrl, card.code);
  const devices: DeviceCounts = {
    mobile: card.mobile_scans,
    tablet: card.tablet_scans,
    desktop: card.desktop_scans,
    bot: card.bot_scans,
    unknown: card.unknown_scans,
  };
  const linkLabel = card.link_type
    ? LINK_TYPE_META[card.link_type].label
    : "No link type";

  return (
    <div>
      <Link
        href="/admin/cards"
        className="inline-flex items-center gap-1 text-xs font-bold text-ink/40 transition hover:text-ink"
      >
        <ChevronLeftIcon className="h-3.5 w-3.5" />
        Back to cards
      </Link>

      <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="flex items-start gap-3.5">
          <LinkTypeMark
            linkType={card.link_type}
            className="h-12 w-12 rounded-2xl"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-3xl leading-none text-ink sm:text-4xl">
                {card.label || `Card ${card.code}`}
              </h1>
              <StatusBadge status={card.status} />
            </div>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink/40">
              <span className="font-mono text-ink/55">/c/{card.code}</span>
              <span>·</span>
              <span>{linkLabel}</span>
              <span>·</span>
              <span>Created {formatDate(card.created_at)}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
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
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[0.66rem] font-bold uppercase tracking-[0.16em] text-coral">
                  Superadmin controls
                </p>
                <h2 className="mt-1 font-display text-2xl text-ink sm:text-3xl">
                  Edit card & owner
                </h2>
                <p className="mt-1.5 text-sm text-ink/45">
                  Update the destination, move the card to another owner, or
                  switch it off entirely.
                </p>
              </div>
              <span className="hidden h-10 w-10 place-items-center rounded-2xl bg-forest/10 text-forest sm:grid">
                <ShieldIcon className="h-5 w-5" />
              </span>
            </div>
            <div className="mt-6">
              <AdminCardForm card={card} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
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
              icon={<QrCodeIcon className="h-4 w-4" />}
              accent="coral"
            />
            <StatCard
              label="Mobile share"
              value={
                card.scan_total > 0
                  ? `${Math.round((card.mobile_scans / card.scan_total) * 100)}%`
                  : "—"
              }
              detail={`${card.mobile_scans} mobile scans`}
              icon={<NfcIcon className="h-4 w-4" />}
              accent="lime"
            />
          </div>

          <div className={cardClass + " p-5 sm:p-6"}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl text-ink">
                  Device breakdown
                </h2>
                <p className="mt-0.5 text-xs text-ink/40">
                  All scans for /c/{card.code}
                </p>
              </div>
            </div>
            <div className="mt-5">
              <DeviceBreakdown counts={devices} />
            </div>
          </div>
        </div>

        <aside className="space-y-4">
          <div className={cardClass + " p-5 sm:p-6"}>
            <h2 className="font-display text-2xl text-ink">QR & short link</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink/40">
              The permanent destination for this physical card.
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
              Ownership
            </p>
            <div className="mt-3">
              <p className="text-sm font-semibold text-ink/70">
                {card.owner_email || "No owner assigned"}
              </p>
              <p className="mt-1 text-[0.68rem] text-ink/35">
                Reassign by entering a different email in the form.
              </p>
            </div>
            <div className="mt-4 border-t border-ink/10 pt-3">
              <p className="text-[0.64rem] font-bold uppercase tracking-[0.14em] text-ink/35">
                Last updated
              </p>
              <p className="mt-1 text-xs text-ink/50">
                {formatDateTime(card.updated_at)}
              </p>
            </div>
          </div>

          <div className="rounded-3xl border border-dashed border-coral/30 bg-coral/[0.03] p-5">
            <p className="text-[0.64rem] font-bold uppercase tracking-[0.14em] text-coral">
              Disable quickly
            </p>
            <p className="mt-2 text-xs leading-relaxed text-ink/45">
              Set the status to <span className="font-bold">Disabled</span> and
              save. Visitors will see a friendly paused page and no scans are
              logged until it is re-enabled.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
