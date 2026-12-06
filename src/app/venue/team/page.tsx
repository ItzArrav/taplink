import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { buttonClass } from "@/components/ui/styles";
import { getVenueForProfile, getCurrentProfile, hasVenuePermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  isStaffRole,
  normalizeStaffPermissions,
  staffLandingPath,
} from "@/lib/staff";
import { TeamManager } from "./team-manager";

export const metadata: Metadata = {
  title: "Team | TapLink",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function VenueTeamPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/venue/team");

  if (!hasVenuePermission(profile, "team")) {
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
              Team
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

  const staff = await prisma.venueStaff.findMany({
    where: { venueId: venue.id },
    orderBy: [{ active: "desc" }, { createdAt: "asc" }],
  });

  return (
    <div className="min-h-screen bg-cream">
      <AppHeader profile={profile} />
      <TeamManager
        venueName={venue.name}
        members={staff.map((member) => ({
          id: member.id,
          name: member.name,
          email: member.email,
          phone: member.phone,
          role: isStaffRole(member.role) ? member.role : "waiter",
          permissions: normalizeStaffPermissions(member.permissions),
          active: member.active,
        }))}
      />
    </div>
  );
}
