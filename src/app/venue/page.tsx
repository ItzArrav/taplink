import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { buttonClass } from "@/components/ui/styles";
import {
  getCurrentProfile,
  getVenueForProfile,
  hasVenuePermission,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import { staffLandingPath } from "@/lib/staff";
import { getVenueBoardData } from "@/lib/venue-data";
import { VenueOrders } from "./venue-orders";

export const metadata: Metadata = {
  title: "Live orders",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function VenuePage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/venue");

  if (
    !hasVenuePermission(profile, "orders") &&
    !hasVenuePermission(profile, "billing")
  ) {
    redirect(staffLandingPath(profile.permissions));
  }

  const venue = await getVenueForProfile(profile);

  if (!venue) {
    return (
      <div className="min-h-screen bg-cream">
        <AppHeader profile={profile} />
        <main className="container-page py-16">
          <div className="mx-auto max-w-lg rounded-[2rem] border border-ink/10 bg-paper p-8 text-center shadow-soft">
            <p className="text-[0.66rem] font-bold uppercase tracking-[0.18em] text-coral">
              Restaurant operations
            </p>
            <h1 className="mt-2 font-display text-4xl text-ink">
              No venue attached yet.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-ink/50">
              Run <code className="rounded bg-ink/5 px-1.5 py-0.5">npm run db:seed</code>{" "}
              to create the demo venue and menu, then reload this page.
            </p>
            <Link
              href="/dashboard"
              className={buttonClass("secondary", "md", "mt-6")}
            >
              Back to dashboard
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const [board, tables, menuCategories, menuItems] = await Promise.all([
    getVenueBoardData(venue.id),
    prisma.venueTable.findMany({
      where: { venueId: venue.id },
      orderBy: { name: "asc" },
      select: { id: true, name: true, code: true, zone: true },
    }),
    prisma.menuCategory.findMany({
      where: { venueId: venue.id },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
    prisma.menuItem.findMany({
      where: { venueId: venue.id },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        price: true,
        categoryId: true,
        available: true,
      },
    }),
  ]);

  return (
    <div className="min-h-screen bg-cream">
      <AppHeader profile={profile} />
      <VenueOrders
        venue={{
          id: venue.id,
          name: venue.name,
          slug: venue.slug,
          banner_url: venue.bannerUrl,
          currency: venue.currency,
          upi_vpa: venue.upiVpa,
          accepting_orders: venue.acceptingOrders,
        }}
        orders={board.orders}
        requests={board.requests}
        bills={board.bills}
        platformCategories={menuCategories.map((category) => ({
          id: category.id,
          name: category.name,
        }))}
        platformItems={menuItems.map((item) => ({
          id: item.id,
          name: item.name,
          price: Number(item.price),
          category_id: item.categoryId,
          available: item.available,
        }))}
        demoTableCode={tables[0]?.code ?? null}
      />
    </div>
  );
}
