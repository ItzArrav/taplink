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
import { getBaseUrl } from "@/lib/app-url";
import { prisma } from "@/lib/db";
import { listShortLinks } from "@/lib/short-links";
import { staffLandingPath } from "@/lib/staff";
import { VenueSettings } from "./venue-settings";

export const metadata: Metadata = {
  title: "Venue settings | TapLink",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function VenueSettingsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/venue/settings");

  if (!hasVenuePermission(profile, "menu")) {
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
              Venue settings
            </p>
            <h1 className="mt-2 font-display text-4xl text-ink">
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

  const [tables, links, baseUrl] = await Promise.all([
    prisma.venueTable.findMany({
      where: { venueId: venue.id },
      orderBy: { name: "asc" },
      select: { id: true, name: true, code: true, zone: true, status: true },
    }),
    listShortLinks(venue.id),
    getBaseUrl(),
  ]);

  return (
    <div className="min-h-screen bg-cream">
      <AppHeader profile={profile} />
      <VenueSettings
        venue={{
          id: venue.id,
          name: venue.name,
          slug: venue.slug,
          branchId: venue.branchId,
          upiVpa: venue.upiVpa,
          googleReviewUrl: venue.googleReviewUrl,
          acceptingOrders: venue.acceptingOrders,
          currency: venue.currency,
        }}
        baseUrl={baseUrl}
        tables={tables.map((table) => ({
          id: table.id,
          name: table.name,
          code: table.code,
          zone: table.zone,
          status: table.status,
        }))}
        links={links}
      />
    </div>
  );
}
