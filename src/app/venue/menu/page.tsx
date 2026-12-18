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
import { MenuManager } from "./menu-manager";

export const metadata: Metadata = {
  title: "Menu management | TapLink",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function VenueMenuPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/venue/menu");

  if (!hasVenuePermission(profile, "menu")) {
    redirect(staffLandingPath(profile.permissions));
  }

  const venue = await getVenueForProfile(profile);

  if (!venue) {
    return (
      <div className="min-h-screen bg-cream">
        <AppHeader profile={profile} />
        <main className="container-page py-16">
          <div className="mx-auto max-w-lg rounded-xl border border-ink/10 bg-paper p-8 text-center shadow-sm">
            <p className="text-[0.66rem] font-semibold text-coral">
              Menu
            </p>
            <h1 className="mt-2 text-4xl text-ink">
              No venue attached yet.
            </h1>
            <Link
              href="/venue"
              className={buttonClass("secondary", "md", "mt-6")}
            >
              Back to orders
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const [categories, items] = await Promise.all([
    prisma.menuCategory.findMany({
      where: { venueId: venue.id },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, sortOrder: true },
    }),
    prisma.menuItem.findMany({
      where: { venueId: venue.id },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        description: true,
        price: true,
        categoryId: true,
        imageUrl: true,
        dietary: true,
        tags: true,
        available: true,
        sortOrder: true,
      },
    }),
  ]);

  return (
    <div className="min-h-screen bg-cream">
      <AppHeader profile={profile} />
      <MenuManager
        venueName={venue.name}
        currency={venue.currency}
        categories={categories.map((category) => ({
          id: category.id,
          name: category.name,
          sort_order: category.sortOrder,
        }))}
        items={items.map((item) => ({
          id: item.id,
          name: item.name,
          description: item.description,
          price: Number(item.price),
          category_id: item.categoryId,
          image_url: item.imageUrl,
          dietary: item.dietary,
          tags: item.tags,
          available: item.available,
          sort_order: item.sortOrder,
        }))}
      />
    </div>
  );
}
