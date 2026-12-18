import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminProfile } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { StatCard } from "@/components/stat-card";
import { buttonClass } from "@/components/ui/styles";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";
import { PlusIcon } from "@/components/icons";
import { openRestaurantPanel } from "./actions";

export const metadata: Metadata = {
  title: "Menu Card",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const PLAN_LABEL: Record<string, string> = {
  starter: "Starter",
  restaurant: "Restaurant",
  business: "Business",
};

export default async function AdminRestaurantsPage() {
  await requireAdminProfile();

  const [venues, workspaces] = await Promise.all([
    prisma.venue.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        slug: true,
        branchId: true,
        phone: true,
        storeCategory: true,
        acceptingOrders: true,
        createdAt: true,
        owner: { select: { id: true, email: true } },
        branch: { select: { name: true, address: true } },
        tables: {
          orderBy: { name: "asc" },
          take: 1,
          select: { code: true },
        },
        _count: {
          select: { orders: true, menuItems: true, staff: true, tables: true },
        },
      },
    }),
    prisma.workspace.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        ownerId: true,
        subscription: {
          select: {
            planTier: true,
            status: true,
            billingCycle: true,
            currentPeriodEnd: true,
          },
        },
      },
    }),
  ]);

  const subscriptionByOwner = new Map<
    string,
    (typeof workspaces)[number]["subscription"]
  >();
  for (const workspace of workspaces) {
    const existing = subscriptionByOwner.get(workspace.ownerId);
    if (!existing || (existing.status !== "active" && workspace.subscription)) {
      subscriptionByOwner.set(workspace.ownerId, workspace.subscription);
    }
  }

  const openOrdersByVenue = new Map<string, number>();
  const openOrderRows =
    venues.length > 0
      ? await prisma.order.groupBy({
          by: ["venueId"],
          where: {
            venueId: { in: venues.map((venue) => venue.id) },
            status: { notIn: ["completed", "cancelled"] },
          },
          _count: { _all: true },
        })
      : [];
  for (const row of openOrderRows) {
    openOrdersByVenue.set(row.venueId, row._count._all);
  }

  const onVenuePlan = venues.filter((venue) => {
    const sub = subscriptionByOwner.get(venue.owner.id);
    return (
      sub &&
      (sub.planTier === "restaurant" || sub.planTier === "business") &&
      (sub.status === "active" || sub.status === "trialing")
    );
  }).length;
  const accepting = venues.filter((venue) => venue.acceptingOrders).length;
  const totalOrders = venues.reduce(
    (sum, venue) => sum + venue._count.orders,
    0,
  );
  const totalTables = venues.reduce(
    (sum, venue) => sum + venue._count.tables,
    0,
  );
  const totalOpenOrders = [...openOrdersByVenue.values()].reduce(
    (sum, count) => sum + count,
    0,
  );

  return (
    <div className="py-2">
      <p className="font-mono text-xs text-ink/40">QR &amp; Menu Suite</p>
      <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl leading-tight text-ink sm:text-4xl">
            Menu Card
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-ink/50">
            Registered restaurants, table QR codes, owner order panels and
            customer menus. Add a restaurant to provision its owner login, menu
            and table QRs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/restaurants/new"
            className={buttonClass("primary", "sm")}
          >
            <PlusIcon className="h-4 w-4" />
            Add Restaurant
          </Link>
          <Link href="/admin/resellers" className={buttonClass("secondary", "sm")}>
            View resellers
          </Link>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Restaurants"
          value={venues.length}
          detail={`${totalTables} table QRs`}
        />
        <StatCard
          label="Accepting orders"
          value={accepting}
          detail="Ordering switched on"
        />
        <StatCard
          label="Open orders"
          value={totalOpenOrders}
          detail="Across all owner panels"
        />
        <StatCard
          label="Total orders"
          value={totalOrders}
          detail={`${onVenuePlan} on Restaurant or Business`}
        />
      </div>

      <div className="mt-6 space-y-3">
        {venues.length === 0 ? (
          <div className="rounded-xl border border-ink/10 bg-paper p-8 text-center text-sm text-ink/50">
            No restaurants yet. Use Add Restaurant to register your first one.
          </div>
        ) : (
          venues.map((venue) => {
            const sub = subscriptionByOwner.get(venue.owner.id);
            const planTone =
              sub?.status === "active" || sub?.status === "trialing"
                ? "text-forest"
                : "text-ink/45";
            const openOrders = openOrdersByVenue.get(venue.id) ?? 0;
            const firstTableCode = venue.tables[0]?.code ?? null;
            const location = venue.branch?.address ?? venue.branch?.name ?? null;
            return (
              <article
                key={venue.id}
                className="ticket flex flex-col gap-4 rounded-xl p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[1.05rem] font-medium text-ink">
                      {venue.name}
                    </h2>
                    <span className="rounded-md border border-ink/10 px-1.5 py-0.5 text-[0.66rem] text-ink/55">
                      {venue.storeCategory ?? "Restaurant"}
                    </span>
                    <span className="font-mono text-[0.68rem] text-ink/35">
                      {venue._count.tables} tables
                    </span>
                    <span
                      className={cn(
                        "stamp",
                        venue.acceptingOrders ? "text-forest" : "text-coral-deep",
                      )}
                    >
                      {venue.acceptingOrders ? "Accepting orders" : "Paused"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink/55">
                    {[location, venue.phone].filter(Boolean).join(" · ") ||
                      "No location or phone yet"}
                  </p>
                  <p className="mt-0.5 text-[0.72rem] text-ink/45">
                    Owner login:{" "}
                    <span className="text-ink/70">{venue.owner.email}</span> ·{" "}
                    {venue._count.menuItems} menu items ·{" "}
                    {venue._count.staff} staff
                  </p>
                  <p className="mt-1 text-[0.72rem] text-ink/40">
                    <span className={cn("font-medium", planTone)}>
                      {sub
                        ? `${PLAN_LABEL[sub.planTier] ?? sub.planTier} · ${sub.status.replace("_", " ")}`
                        : "No plan"}
                    </span>
                    {sub?.currentPeriodEnd
                      ? ` · renews ${formatDate(sub.currentPeriodEnd.toISOString())}`
                      : ""}{" "}
                    · joined {formatDate(venue.createdAt.toISOString())}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link
                    href={`/admin/restaurants/${venue.id}/qrs`}
                    className={buttonClass("secondary", "sm")}
                  >
                    Table QRs ({venue._count.tables})
                  </Link>
                  {firstTableCode ? (
                    <a
                      href={`/t/${firstTableCode}`}
                      target="_blank"
                      rel="noreferrer"
                      className={buttonClass("secondary", "sm")}
                    >
                      Customer Menu
                    </a>
                  ) : (
                    <span className={buttonClass("secondary", "sm", "pointer-events-none opacity-50")}>
                      Customer Menu
                    </span>
                  )}
                  {venue.branchId ? (
                    <form action={openRestaurantPanel}>
                      <input type="hidden" name="venueId" value={venue.id} />
                      <button className={buttonClass("primary", "sm")}>
                        Owner Panel ({openOrders})
                      </button>
                    </form>
                  ) : (
                    <span className="text-[0.72rem] text-ink/35">
                      No branch linked
                    </span>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
