import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { StatCard } from "@/components/stat-card";
import { requireProfile } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDate, formatNumber } from "@/lib/format";
import { cardLicenseState, formatLicenseDate } from "@/lib/billing/card-license";
import { buttonClass, inputClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { generateResellerCards } from "./actions";

export const metadata: Metadata = {
  title: "Reseller panel",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type StatusFilter = "all" | "unassigned" | "claimed";

const TABS: Array<{ key: StatusFilter; label: string }> = [
  { key: "all", label: "All cards" },
  { key: "unassigned", label: "Ready to hand out" },
  { key: "claimed", label: "Claimed" },
];

export default async function ResellerPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { profile } = await requireProfile();

  if (profile.role === "superadmin") {
    redirect("/admin/resellers");
  }
  if (profile.role !== "reseller") {
    redirect("/dashboard");
  }

  const params = await searchParams;
  const filter: StatusFilter =
    params.status === "unassigned" || params.status === "claimed"
      ? params.status
      : "all";

  const cards = await prisma.card.findMany({
    where: { resellerId: profile.id },
    orderBy: { createdAt: "desc" },
    take: 300,
    include: {
      owner: { select: { email: true } },
    },
  });

  const cardIds = cards.map((card) => card.id);
  const scanCounts =
    cardIds.length > 0
      ? await prisma.scan.groupBy({
          by: ["cardId"],
          where: { cardId: { in: cardIds } },
          _count: { _all: true },
        })
      : [];
  const scansByCard = new Map(
    scanCounts.map((row) => [row.cardId, row._count._all]),
  );

  const unassigned = cards.filter((card) => !card.ownerId).length;
  const claimed = cards.length - unassigned;
  const disabled = cards.filter((card) => card.status === "disabled").length;
  const totalScans = scanCounts.reduce((sum, row) => sum + row._count._all, 0);

  const counts: Record<StatusFilter, number> = {
    all: cards.length,
    unassigned,
    claimed,
  };

  const visibleCards = cards.filter((card) => {
    if (filter === "unassigned") return !card.ownerId;
    if (filter === "claimed") return Boolean(card.ownerId);
    return true;
  });

  return (
    <div className="min-h-screen bg-cream">
      <AppHeader profile={profile} />
      <main id="main" className="container-page py-7 sm:py-9">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-xs text-ink/40">Reseller panel</p>
            <h1 className="mt-2 text-3xl leading-tight text-ink sm:text-4xl">
              Your cards
            </h1>
            <p className="mt-2 text-sm text-ink/50">
              {profile.email} · {cards.length} cards · {unassigned} ready to hand
              out · {claimed} claimed by customers
            </p>
          </div>
          <Link href="/shop" className={buttonClass("secondary", "sm")}>
            Order hardware stock
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="Total cards"
            value={cards.length}
            detail={`${disabled} disabled`}
          />
          <StatCard
            label="Ready to hand out"
            value={unassigned}
            detail="Unassigned stock"
          />
          <StatCard
            label="Claimed"
            value={claimed}
            detail="Customers using them"
          />
          <StatCard
            label="Total scans"
            value={totalScans}
            detail="Across your stock"
          />
        </div>

        <div className="mt-7 grid gap-4 lg:grid-cols-[1fr_0.42fr] lg:items-start">
          <div>
            <div className="-mb-px flex gap-1 overflow-x-auto border-b border-ink/10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {TABS.map((tab) => (
                <Link
                  key={tab.key}
                  href={tab.key === "all" ? "/reseller" : `/reseller?status=${tab.key}`}
                  aria-current={filter === tab.key ? "page" : undefined}
                  className={cn(
                    "flex min-h-10 shrink-0 items-center gap-1.5 border-b-2 px-3 pb-2 pt-1 text-[13px] transition",
                    filter === tab.key
                      ? "border-forest font-medium text-ink"
                      : "border-transparent text-ink/50 hover:text-ink",
                  )}
                >
                  {tab.label}
                  <span
                    className={cn(
                      "font-mono text-[0.68rem] tabular-nums",
                      filter === tab.key ? "text-forest" : "text-ink/35",
                    )}
                  >
                    {counts[tab.key]}
                  </span>
                </Link>
              ))}
            </div>

            <div className="mt-4 space-y-2.5">
              {visibleCards.length === 0 ? (
                <div className="ticket rounded-xl px-6 py-12 text-center">
                  <p className="text-lg font-medium text-ink/75">
                    {cards.length === 0
                      ? "No cards yet."
                      : "No cards in this view."}
                  </p>
                  <p className="mt-1 text-sm text-ink/45">
                    {cards.length === 0
                      ? "Generate your first batch to start handing cards to customers."
                      : "Try another filter to see the rest of your stock."}
                  </p>
                </div>
              ) : (
                visibleCards.map((card) => {
                  const license = cardLicenseState(card.renewsAt);
                  const scans = scansByCard.get(card.id) ?? 0;
                  const badgeTone =
                    card.status === "disabled"
                      ? "text-coral-deep"
                      : card.ownerId
                        ? "text-forest"
                        : "text-ink/45";
                  return (
                    <div
                      key={card.id}
                      className="ticket flex flex-wrap items-center justify-between gap-3 rounded-xl p-4"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-mono text-sm text-ink">
                            /c/{card.code}
                          </p>
                          <span className={cn("stamp", badgeTone)}>
                            {card.status === "disabled"
                              ? "Disabled"
                              : card.ownerId
                                ? "Claimed"
                                : "Unassigned"}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs text-ink/55">
                          {card.owner?.email ??
                            "Unassigned — give it to a customer"}
                        </p>
                        <p className="mt-0.5 text-[0.72rem] text-ink/40">
                          {card.label ?? "No label"} · {license} · until{" "}
                          {formatLicenseDate(card.renewsAt)} ·{" "}
                          {formatNumber(scans)} scans
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="hidden font-mono text-[0.68rem] text-ink/35 sm:inline">
                          {formatDate(card.createdAt.toISOString())}
                        </span>
                        <a
                          href={`/api/cards/${card.id}/qr?format=png&download=1`}
                          className={buttonClass("secondary", "sm")}
                        >
                          QR
                        </a>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="space-y-4">
            <form
              action={generateResellerCards}
              className="ticket rounded-xl p-5"
            >
              <h2 className="text-xl font-medium text-ink">Generate cards</h2>
              <p className="mt-1 text-xs leading-relaxed text-ink/55">
                New cards start unassigned. The customer scans the QR, signs in
                and claims the card as their own.
              </p>
              <label
                htmlFor="quantity"
                className="mt-4 block text-xs font-medium text-ink/50"
              >
                Quantity
              </label>
              <input
                id="quantity"
                name="quantity"
                type="number"
                min="1"
                max="50"
                defaultValue="10"
                className={`${inputClass} mt-1`}
              />
              <button className={buttonClass("primary", "md", "mt-3 w-full")}>
                Generate cards
              </button>
              <p className="mt-2 text-center text-[0.7rem] text-ink/40">
                Up to 50 cards per batch.
              </p>
            </form>

            <div className="rounded-xl border border-ink/10 bg-paper p-5">
              <h2 className="text-sm font-medium text-ink">How stock works</h2>
              <ol className="mt-3 space-y-2 text-xs leading-relaxed text-ink/55">
                <li>1. Generate a batch of unassigned cards.</li>
                <li>2. Download the QR codes and hand cards to customers.</li>
                <li>3. Customers scan, sign in and claim their card.</li>
                <li>4. Wholesale hardware is invoiced separately.</li>
              </ol>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
