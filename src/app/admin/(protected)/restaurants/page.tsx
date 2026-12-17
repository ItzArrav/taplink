import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminProfile } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { StatCard } from "@/components/stat-card";
import { buttonClass } from "@/components/ui/styles";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";
import { openRestaurantPanel } from "./actions";

export const metadata: Metadata = {
  title: "Restaurants",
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

  const venues = await prisma.venue.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      slug: true,
      branchId: true,
      acceptingOrders: true,
      createdAt: true,
      owner: { select: { id: true, email: true } },
      branch: { select: { name: true } },
      _count: {
        select: { orders: true, menuItems: true, staff: true, tables: true },
      },
    },
  });

  const ownerIds = [...new Set(venues.map((venue) => venue.owner.id))];
  const workspaces =
    ownerIds.length > 0
      ? await prisma.workspace.findMany({
          where: { ownerId: { in: ownerIds } },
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
        })
      : [];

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

  return (
    <div className="py-2">
      <p className="font-mono text-xs text-ink/40">Platform</p>
      <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl leading-tight text-ink sm:text-4xl">
            Restaurants
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-ink/50">
            Every venue on the platform, its owner, plan and activity. Open a
            restaurant panel to work its orders board as superadmin.
          </p>
        </div>
        <Link href="/admin/resellers" className={buttonClass("secondary", "sm")}>
          View resellers
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Restaurants"
          value={venues.length}
          detail="Venues on the platform"
        />
        <StatCard
          label="Accepting orders"
          value={accepting}
          detail="Ordering switched on"
        />
        <StatCard
          label="On Restaurant or Business"
          value={onVenuePlan}
          detail="Active or trialing"
        />
        <StatCard
          label="Total orders"
          value={totalOrders}
          detail="Across all venues"
        />
      </div>

      <div className="mt-6 space-y-3">
        {venues.length === 0 ? (
          <div className="rounded-xl border border-ink/10 bg-paper p-8 text-center text-sm text-ink/50">
            No restaurants yet. A venue appears here once an owner sets one up
            on the Restaurant or Business plan.
          </div>
        ) : (
          venues.map((venue) => {
            const sub = subscriptionByOwner.get(venue.owner.id);
            const planTone =
              sub?.status === "active" || sub?.status === "trialing"
                ? "text-forest"
                : "text-ink/45";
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
                    <span className="font-mono text-[0.68rem] text-ink/35">
                      /{venue.slug}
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
                    {venue.owner.email}
                    {venue.branch ? ` · ${venue.branch.name}` : ""}
                  </p>
                  <p className="mt-0.5 text-[0.72rem] text-ink/40">
                    {venue._count.tables} tables · {venue._count.menuItems} menu
                    items · {venue._count.staff} staff ·{" "}
                    {venue._count.orders} orders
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
                  {venue.branchId ? (
                    <form action={openRestaurantPanel}>
                      <input type="hidden" name="venueId" value={venue.id} />
                      <button className={buttonClass("secondary", "sm")}>
                        Open restaurant panel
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
