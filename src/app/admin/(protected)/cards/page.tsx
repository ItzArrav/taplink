import Link from "next/link";
import type { Metadata } from "next";
import { requireAdminProfile } from "@/lib/auth";
import { adminCards } from "@/lib/admin-service";
import { StatusBadge } from "@/components/ui/badges";
import { LinkTypeMark } from "@/components/ui/badges";
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  DownloadIcon,
  ExternalLinkIcon,
  PlusIcon,
  QrCodeIcon,
  SearchIcon,
} from "@/components/icons";
import {
  buttonClass,
  cardClass,
  inputClass,
  selectClass,
} from "@/components/ui/styles";
import { formatDate, formatNumber } from "@/lib/format";
import { LINK_TYPE_META } from "@/lib/links";
import type { AdminCardRow, CardStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "Cards",
  robots: { index: false, follow: false },
};

const PAGE_SIZE = 25;
const STATUS_VALUES: CardStatus[] = ["unassigned", "active", "disabled"];

function parseStatus(value: string | undefined): CardStatus | null {
  return value && STATUS_VALUES.includes(value as CardStatus)
    ? (value as CardStatus)
    : null;
}

function cardsHref(options: {
  q?: string;
  status?: CardStatus | null;
  page?: number;
}) {
  const params = new URLSearchParams();
  if (options.q) params.set("q", options.q);
  if (options.status) params.set("status", options.status);
  if (options.page && options.page > 1) params.set("page", String(options.page));
  const query = params.toString();
  return query ? `/admin/cards?${query}` : "/admin/cards";
}

export default async function AdminCardsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  await requireAdminProfile();

  const params = await searchParams;
  const search = (params.q ?? "").trim().slice(0, 120);
  const status = parseStatus(params.status);
  const requestedPage = Math.max(
    1,
    Number.parseInt(params.page ?? "1", 10) || 1,
  );

  const { rows: cards, total } = await adminCards({
    search: search || null,
    status,
    limit: PAGE_SIZE,
    offset: (requestedPage - 1) * PAGE_SIZE,
  });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = Boolean(search || status);
  const exportParams = new URLSearchParams();
  if (search) exportParams.set("q", search);
  if (status) exportParams.set("status", status);
  const exportHref = `/api/admin/cards/export${
    exportParams.toString() ? `?${exportParams.toString()}` : ""
  }`;

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[0.66rem] font-bold uppercase tracking-[0.18em] text-coral">
            Card fleet
          </p>
          <h1 className="mt-2 font-display text-4xl leading-none text-ink sm:text-5xl">
            Every card, one table.
          </h1>
          <p className="mt-2.5 text-sm text-ink/45">
            {formatNumber(total)} {total === 1 ? "card" : "cards"}
            {hasFilters ? " matching your filters" : " in the fleet"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={exportHref} className={buttonClass("secondary", "sm")}>
            <DownloadIcon className="h-3.5 w-3.5" />
            CSV for NFC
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

      <div className={cardClass + " mt-6 overflow-hidden"}>
        <div className="border-b border-ink/10 bg-cream/30 p-4">
          <form
            action="/admin/cards"
            method="get"
            className="flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <div className="relative flex-1">
              <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/30" />
              <input
                name="q"
                defaultValue={search}
                placeholder="Search card number, label, or owner email"
                className={`${inputClass} h-11 py-2 pl-10`}
                aria-label="Search cards"
                maxLength={120}
              />
            </div>
            <select
              name="status"
              defaultValue={status ?? ""}
              className={`${selectClass} h-11 py-2 sm:w-44`}
              aria-label="Filter by status"
            >
              <option value="">All statuses</option>
              <option value="unassigned">Unassigned</option>
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
            </select>
            <button
              type="submit"
              className={buttonClass("primary", "md", "h-11 px-5")}
            >
              Filter
            </button>
            {hasFilters && (
              <Link
                href="/admin/cards"
                className="text-center text-xs font-bold text-ink/35 transition hover:text-ink/60 sm:px-2"
              >
                Clear
              </Link>
            )}
          </form>
        </div>

        {cards.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-forest/10 text-forest">
              <QrCodeIcon className="h-6 w-6" />
            </span>
            <h2 className="mt-4 font-display text-2xl text-ink">
              {hasFilters ? "No cards match those filters." : "No cards yet."}
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink/45">
              {hasFilters
                ? "Try a different number, label, owner, or status."
                : "Generate your first batch of sequential cards and export them for printing."}
            </p>
            <div className="mt-5 flex justify-center gap-2">
              {hasFilters ? (
                <Link
                  href="/admin/cards"
                  className={buttonClass("secondary", "md")}
                >
                  Clear filters
                </Link>
              ) : (
                <Link
                  href="/admin/cards/generate"
                  className={buttonClass("primary", "md")}
                >
                  <PlusIcon className="h-4 w-4" />
                  Generate cards
                </Link>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[64rem] text-left">
                <thead>
                  <tr className="border-b border-ink/10 text-[0.62rem] font-bold uppercase tracking-[0.12em] text-ink/35">
                    <th className="px-5 py-3.5 font-bold">Card number</th>
                    <th className="px-3 py-3.5 font-bold">Status</th>
                    <th className="px-3 py-3.5 font-bold">Owner</th>
                    <th className="px-3 py-3.5 font-bold">Destination</th>
                    <th className="px-3 py-3.5 text-right font-bold">Scans</th>
                    <th className="px-3 py-3.5 font-bold">Created</th>
                    <th className="px-5 py-3.5 text-right font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/[0.06]">
                  {cards.map((card) => (
                    <tr
                      key={card.id}
                      className="group transition hover:bg-cream/40"
                    >
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/admin/cards/${card.id}`}
                          className="block"
                        >
                          <span className="font-mono text-xs font-bold text-ink/75">
                            /c/{card.code}
                          </span>
                          <span className="mt-0.5 block max-w-[12rem] truncate text-[0.68rem] text-ink/35">
                            {card.label || "Untitled card"}
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-3.5">
                        <StatusBadge status={card.status} />
                      </td>
                      <td className="px-3 py-3.5">
                        <span className="block max-w-[13rem] truncate text-xs text-ink/55">
                          {card.owner_email || "—"}
                        </span>
                      </td>
                      <td className="px-3 py-3.5">
                        <DestinationCell card={card} />
                      </td>
                      <td className="px-3 py-3.5 text-right">
                        <p className="text-sm font-bold tabular-nums text-ink/75">
                          {formatNumber(card.scan_total)}
                        </p>
                        <p className="text-[0.62rem] text-ink/30">
                          {formatNumber(card.scan_last_30_days)} / 30d
                        </p>
                      </td>
                      <td className="px-3 py-3.5 text-xs text-ink/40">
                        {formatDate(card.created_at)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <a
                            href={`/api/cards/${card.id}/qr?format=png&download=1&v=2`}
                            className="grid h-8 w-8 place-items-center rounded-full text-ink/30 transition hover:bg-forest/10 hover:text-forest"
                            title="Download QR (PNG)"
                            aria-label={`Download QR for ${card.code}`}
                          >
                            <DownloadIcon className="h-4 w-4" />
                          </a>
                          <Link
                            href={`/admin/cards/${card.id}`}
                            className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[0.68rem] font-bold text-forest transition hover:bg-forest/10"
                          >
                            Manage
                            <ArrowRightIcon className="h-3 w-3" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-ink/[0.07] md:hidden">
              {cards.map((card) => (
                <Link
                  key={card.id}
                  href={`/admin/cards/${card.id}`}
                  className="block p-4 transition hover:bg-cream/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <LinkTypeMark
                        linkType={card.link_type}
                        className="h-9 w-9 rounded-xl"
                      />
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-bold text-ink/75">
                          /c/{card.code}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-ink/45">
                          {card.label || "Untitled card"}
                        </p>
                        <p className="mt-1 truncate text-[0.65rem] text-ink/30">
                          {card.owner_email || "Unassigned"}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={card.status} />
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-ink/[0.06] pt-2.5">
                    <div className="flex gap-4 text-[0.62rem] text-ink/35">
                      <span>
                        <span className="font-bold text-ink/65">
                          {formatNumber(card.scan_total)}
                        </span>{" "}
                        scans
                      </span>
                      <span>{formatDate(card.created_at)}</span>
                    </div>
                    <ArrowRightIcon className="h-3.5 w-3.5 text-ink/25" />
                  </div>
                </Link>
              ))}
            </div>

            <div className="flex flex-col items-center justify-between gap-3 border-t border-ink/10 px-4 py-3.5 sm:flex-row">
              <p className="text-[0.68rem] text-ink/35">
                Page {requestedPage} of {totalPages} · {formatNumber(total)}{" "}
                total
              </p>
              <div className="flex gap-2">
                {requestedPage > 1 ? (
                  <Link
                    href={cardsHref({
                      q: search,
                      status,
                      page: requestedPage - 1,
                    })}
                    className={buttonClass("secondary", "sm", "h-8 px-3")}
                  >
                    <ChevronLeftIcon className="h-3.5 w-3.5" />
                    Previous
                  </Link>
                ) : (
                  <span className={buttonClass("secondary", "sm", "h-8 px-3 opacity-40")}>
                    <ChevronLeftIcon className="h-3.5 w-3.5" />
                    Previous
                  </span>
                )}
                {requestedPage < totalPages ? (
                  <Link
                    href={cardsHref({
                      q: search,
                      status,
                      page: requestedPage + 1,
                    })}
                    className={buttonClass("secondary", "sm", "h-8 px-3")}
                  >
                    Next
                    <ArrowRightIcon className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <span className={buttonClass("secondary", "sm", "h-8 px-3 opacity-40")}>
                    Next
                    <ArrowRightIcon className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      <p className="mt-4 flex items-center gap-1.5 text-[0.66rem] text-ink/30">
        <ExternalLinkIcon className="h-3 w-3" />
        The CSV export includes short URLs ready for NFC programming, filtered
        by your current search and status.
      </p>
    </div>
  );
}

function DestinationCell({ card }: { card: AdminCardRow }) {
  if (!card.destination_url) {
    return <span className="text-xs text-ink/30">No destination</span>;
  }

  let host = card.destination_url;
  try {
    host = new URL(card.destination_url).hostname.replace(/^www\./, "");
  } catch {
    // Keep the raw value.
  }

  return (
    <div className="max-w-[14rem]">
      <p className="text-[0.68rem] font-semibold text-ink/55">
        {card.link_type ? LINK_TYPE_META[card.link_type].shortLabel : "Raw URL"}
      </p>
      <p className="truncate text-[0.65rem] text-ink/30">{host}</p>
    </div>
  );
}
