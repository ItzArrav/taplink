import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { StaffLoginForm } from "@/components/auth/staff-login-form";
import { SiteFooter } from "@/components/site-footer";
import { CheckIcon, LockIcon, ShieldIcon } from "@/components/icons";
import { getCurrentProfile } from "@/lib/auth";
import { sanitizeNextPath } from "@/lib/safe-next";
import { staffLandingPath } from "@/lib/staff";

export const metadata: Metadata = {
  title: "Staff sign in | TapLink",
  description: "Sign in to your venue floor with a password or PIN.",
  robots: { index: false, follow: false },
};

export default async function StaffLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const next = sanitizeNextPath(params.next, "/venue");
  const initialError = params.error ? params.error.slice(0, 240) : null;
  const profile = await getCurrentProfile();

  if (profile?.role === "staff") {
    redirect(staffLandingPath(profile.permissions));
  }
  if (profile) {
    redirect("/venue");
  }

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <div className="container-page flex h-[4.5rem] items-center justify-between">
        <Logo />
        <Link
          href="/login"
          className="text-xs font-bold uppercase tracking-[0.12em] text-ink/40 transition hover:text-ink"
        >
          Owner sign in
        </Link>
      </div>

      <main
        id="main"
        className="container-page flex flex-1 items-center py-8 sm:py-12"
      >
        <div className="grid w-full overflow-hidden rounded-[2.25rem] border border-ink/10 bg-paper/80 shadow-soft lg:grid-cols-[1fr_0.92fr]">
          <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-14">
            <div className="mx-auto w-full max-w-md">
              <div className="mb-5 flex items-center gap-2">
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-forest text-lime">
                  <LockIcon className="h-4.5 w-4.5" />
                </span>
                <span className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-coral">
                  Venue staff access
                </span>
              </div>
              <h1 className="text-balance font-display text-4xl leading-[1.02] text-ink sm:text-5xl">
                Welcome to the floor.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-ink/50">
                Use the account your venue owner created for you. Password or
                PIN — no email link needed.
              </p>

              <div className="mt-8">
                <StaffLoginForm next={next} initialError={initialError} />
              </div>

              <div className="mt-7 flex items-start gap-3 rounded-2xl border border-ink/10 bg-cream/50 p-4">
                <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
                <p className="text-xs leading-relaxed text-ink/45">
                  Staff accounts are invite-only. There is no public sign-up —
                  your owner or manager creates accounts from the Team page.
                </p>
              </div>
            </div>
          </div>

          <aside className="relative hidden overflow-hidden bg-forest-deep p-10 text-cream lg:flex lg:flex-col lg:justify-between xl:p-12">
            <div className="pointer-events-none absolute inset-0 bg-dot-grid-light opacity-25" />
            <div className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-lime/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-20 h-80 w-80 rounded-full bg-coral/15 blur-3xl" />

            <div className="relative">
              <p className="text-[0.65rem] font-bold uppercase tracking-[0.18em] text-lime/70">
                One shift, one screen
              </p>
              <p className="mt-4 max-w-sm font-display text-[2.2rem] leading-[1.05] text-cream">
                Orders, kitchen, billing. Right where you work.
              </p>
            </div>

            <div className="relative space-y-3">
              {[
                "Live orders and table sessions",
                "Kitchen display with one-tap updates",
                "UPI and counter settlement with receipts",
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2.5 text-sm text-cream/60"
                >
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-lime/15 text-lime">
                    <CheckIcon className="h-3 w-3" />
                  </span>
                  {item}
                </div>
              ))}
            </div>
          </aside>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
