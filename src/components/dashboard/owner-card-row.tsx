import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import { LinkTypeMark, StatusBadge } from "@/components/ui/badges";
import { getDestinationPreview, LINK_TYPE_META } from "@/lib/links";
import { formatDate, formatNumber } from "@/lib/format";
import type { MyCardRow } from "@/types/database";

function destinationHost(value: string | null): string {
  if (!value) return "No destination yet";
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

export function OwnerCardRow({ card }: { card: MyCardRow }) {
  const label = card.label || "Untitled card";
  const linkLabel = card.link_type
    ? LINK_TYPE_META[card.link_type].label
    : "Not configured";
  const isProfile =
    card.link_type === "vcard" || card.link_type === "hub";

  return (
    <Link
      href={`/dashboard/cards/${card.id}`}
      className="ticket group grid gap-4 rounded-xl p-4 transition hover:border-forest/30 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:p-5"
    >
      <LinkTypeMark linkType={card.link_type} />

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate text-[0.95rem] font-medium text-ink">{label}</h3>
          <StatusBadge status={card.status} />
          {card.status === "active" && !isProfile && !card.destination_url && (
            <span className="stamp text-coral-deep">Needs destination</span>
          )}
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink/40">
          <span className="font-mono text-ink/45">/c/{card.code}</span>
          <span className="text-ink/20">·</span>
          <span>{linkLabel}</span>
          <span className="text-ink/20">·</span>
          <span className="truncate">
            {isProfile
              ? card.link_type === "vcard"
                ? "Contact card page"
                : "Social hub page"
              : destinationHost(card.destination_url)}
          </span>
        </p>
        <p className="mt-0.5 text-[0.72rem] text-ink/25">
          {getDestinationPreview(card.link_type, card.destination_url) === null
            ? "Choose where this tap should go"
            : `Created ${formatDate(card.created_at)}`}
        </p>
      </div>

      <div className="flex items-center justify-between gap-5 border-t border-ink/[0.07] pt-3 sm:justify-end sm:border-0 sm:pt-0">
        <div className="flex gap-5">
          <div>
            <p className="text-[0.68rem] text-ink/40">Total</p>
            <p className="mt-0.5 font-mono text-[0.82rem] tabular-nums text-ink">
              {formatNumber(card.scan_total)}
            </p>
          </div>
          <div>
            <p className="text-[0.68rem] text-ink/40">30 days</p>
            <p className="mt-0.5 font-mono text-[0.82rem] tabular-nums text-ink">
              {formatNumber(card.scan_last_30_days)}
            </p>
          </div>
        </div>
        <span className="grid h-8 w-8 place-items-center rounded-md border border-ink/10 text-ink/35 transition group-hover:border-forest group-hover:bg-forest group-hover:text-cream">
          <ArrowRightIcon className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );
}
