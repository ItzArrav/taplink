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
import { staffLandingPath } from "@/lib/staff";
import { getKitchenOrders } from "@/lib/venue-data";
import { KitchenBoard } from "./kitchen-board";

export const metadata: Metadata = {
  title: "Kitchen display | TapLink",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function KitchenPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/venue/kitchen");

  if (!hasVenuePermission(profile, "kitchen")) {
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
              Kitchen display
            </p>
            <h1 className="mt-2 font-display text-4xl text-ink">
              No venue attached yet.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-ink/50">
              Create or seed a venue before opening the kitchen screen.
            </p>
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

  const orders = await getKitchenOrders(venue.id);

  return (
    <div className="min-h-screen bg-cream">
      <AppHeader profile={profile} />
      <KitchenBoard
        venueName={venue.name}
        currency={venue.currency}
        initialOrders={orders}
      />
    </div>
  );
}
