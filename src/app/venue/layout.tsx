import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { buttonClass } from "@/components/ui/styles";
import { getCurrentProfile, getVenueForProfile } from "@/lib/auth";
import { planIncludesVenue } from "@/lib/billing/plans";
import { getWorkspaceForUser } from "@/lib/billing/workspace-service";

/**
 * The restaurant module is its own plan in the product matrix. Link-only
 * workspaces keep the dashboard; venue operations need Restaurant or Business.
 */
export default async function VenueLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/venue");

  if (profile.role === "superadmin") {
    return <>{children}</>;
  }

  const venue = await getVenueForProfile(profile);
  const ownerId = venue?.ownerId ?? profile.id;
  const workspace = await getWorkspaceForUser(ownerId);
  const subscription = workspace?.subscription ?? null;

  const allowed =
    planIncludesVenue(subscription?.planTier) &&
    (subscription?.status === "active" || subscription?.status === "trialing");

  if (allowed) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-cream">
      <AppHeader profile={profile} />
      <main id="main" className="container-page py-16">
        <div className="mx-auto max-w-lg rounded-[2rem] border border-ink/10 bg-paper p-8 text-center shadow-soft">
          <p className="text-[0.66rem] font-bold uppercase tracking-[0.18em] text-coral">
            Restaurant module
          </p>
          <h1 className="mt-2 font-display text-4xl leading-tight text-ink">
            Table ordering lives on the Restaurant plan.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ink/55">
            Starter is for link cards. Live tables, kitchen display, UPI bills
            and receipts are included with Restaurant at ₹299/month (or ₹2,499
            a year) — and with Business.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <Link
              href="/dashboard?checkout=1"
              className={buttonClass("primary", "md")}
            >
              Choose the Restaurant plan
            </Link>
            <Link
              href="/dashboard"
              className={buttonClass("secondary", "md")}
            >
              Back to dashboard
            </Link>
          </div>
          <p className="mt-4 text-[0.68rem] text-ink/35">
            Already subscribed? Refresh after Razorpay confirms the payment.
          </p>
        </div>
      </main>
    </div>
  );
}
