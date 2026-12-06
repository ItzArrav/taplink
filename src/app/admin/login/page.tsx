import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { LoginForm } from "@/components/auth/login-form";
import { LockIcon, ShieldIcon } from "@/components/icons";
import { buttonClass } from "@/components/ui/styles";
import { getCurrentProfile } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Admin access",
  description: "TapLink staff sign-in.",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const initialError = params.error ? params.error.slice(0, 240) : null;
  const profile = await getCurrentProfile();

  if (profile?.role === "superadmin") {
    redirect("/admin");
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-forest-deep text-cream">
      <div className="pointer-events-none absolute inset-0 bg-dot-grid-light opacity-25" />
      <div className="pointer-events-none absolute -left-32 top-1/4 h-[28rem] w-[28rem] rounded-full bg-lime/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-[30rem] w-[30rem] rounded-full bg-coral/15 blur-3xl" />

      <header className="container-page relative flex h-20 items-center justify-between">
        <Logo tone="light" href="/" />
        <Link
          href="/"
          className="text-xs font-bold uppercase tracking-[0.12em] text-cream/40 transition hover:text-cream"
        >
          Back to site
        </Link>
      </header>

      <main
        id="main"
        className="container-page relative flex flex-1 items-center justify-center py-10 sm:py-16"
      >
        <div className="w-full max-w-[29rem]">
          <div className="mb-6 flex justify-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl border border-cream/15 bg-cream/[0.06] text-lime">
              <LockIcon className="h-6 w-6" />
            </span>
          </div>
          <div className="rounded-[2rem] border border-cream/10 bg-cream p-6 text-ink shadow-lift sm:p-8">
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-coral">
              Staff only
            </p>
            <h1 className="mt-2 font-display text-3xl text-ink sm:text-4xl">
              Admin access.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink/50">
              Sign in with the superadmin email. Your profile role is checked
              before any admin data is served.
            </p>

            {profile && (
              <div className="mt-5 rounded-2xl border border-coral/20 bg-coral/[0.06] p-4 text-sm text-coral-deep">
                <p className="font-bold">This account isn&apos;t a superadmin.</p>
                <p className="mt-1 text-xs leading-relaxed text-coral-deep/80">
                  You&apos;re signed in as {profile.email}. Sign in with a staff
                  account, or go back to your owner dashboard.
                </p>
                <Link
                  href="/dashboard"
                  className={buttonClass("secondary", "sm", "mt-3")}
                >
                  Owner dashboard
                </Link>
              </div>
            )}

            <div className="mt-7">
              <LoginForm
                next="/admin"
                initialError={initialError}
                admin
                passwordEnabled={
                  process.env.NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN === "true"
                }
              />
            </div>
          </div>

          <p className="mt-5 flex items-center justify-center gap-2 text-center text-[0.68rem] font-semibold text-cream/35">
            <ShieldIcon className="h-3.5 w-3.5" />
            Role checks protect every page and action.
          </p>
        </div>
      </main>
    </div>
  );
}
