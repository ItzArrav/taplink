import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { SiteFooter } from "@/components/site-footer";
import { TapCardVisual } from "@/components/tap-card";
import { LoginForm } from "@/components/auth/login-form";
import { ArrowRightIcon, CheckIcon, ShieldIcon } from "@/components/icons";
import { getAuthUser } from "@/lib/auth";
import { sanitizeNextPath } from "@/lib/safe-next";

export const metadata: Metadata = {
  title: "Sign in",
  description:
    "Sign in to TapLink with a magic link and manage your NFC + QR card destinations.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const next = sanitizeNextPath(params.next, "/dashboard");
  const initialError = params.error ? params.error.slice(0, 240) : null;
  const user = await getAuthUser();

  if (user) {
    redirect(next.startsWith("/admin") ? "/admin" : "/dashboard");
  }

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <div className="container-page flex h-[4.5rem] items-center justify-between">
        <Logo />
        <Link
          href="/"
          className="text-xs font-bold uppercase tracking-[0.12em] text-ink/40 transition hover:text-ink"
        >
          Back to home
        </Link>
      </div>

      <main id="main" className="container-page flex flex-1 items-center py-8 sm:py-12">
        <div className="grid w-full overflow-hidden rounded-[2.25rem] border border-ink/10 bg-paper/80 shadow-soft lg:grid-cols-[1fr_0.92fr]">
          <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-14">
            <div className="mx-auto w-full max-w-md">
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-coral">
                Owner access
              </p>
              <h1 className="mt-3 text-balance font-display text-4xl leading-[1.02] text-ink sm:text-5xl">
                Welcome back.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-ink/50">
                Sign in to change your destination, check your scans, or claim a
                card that&apos;s waiting for you.
              </p>

              <div className="mt-8">
                <LoginForm
                  next={next}
                  initialError={initialError}
                  passwordEnabled={
                    process.env.NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN === "true"
                  }
                />
              </div>

              <p className="mt-5 text-center text-xs text-ink/40">
                Restaurant staff?{" "}
                <Link
                  href="/staff/login"
                  className="font-bold text-coral transition hover:text-coral-deep"
                >
                  Sign in with password or PIN
                </Link>
              </p>

              <div className="mt-7 flex items-start gap-3 rounded-2xl border border-ink/10 bg-cream/50 p-4">
                <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
                <p className="text-xs leading-relaxed text-ink/45">
                  Only you can see your cards and scan data. Access is tied to
                  your private sign-in session.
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
                Built for the counter
              </p>
              <p className="mt-4 max-w-sm font-display text-[2.2rem] leading-[1.05] text-cream">
                Print the card once. Point it anywhere.
              </p>
            </div>

            <div className="relative my-8 max-w-sm">
              <TapCardVisual
                code="lumen"
                qrValue="https://taplink.app/c/lumen"
                label="Tap to leave a review"
                rotate
              />
            </div>

            <div className="relative space-y-3">
              {[
                "Google Review flow ready on day one",
                "Live scans without slowing the redirect",
                "Change the link from any phone",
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
              <div className="flex items-center gap-1.5 pt-4 text-xs font-bold text-lime/80">
                One tap. Endless second chances.
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </div>
            </div>
          </aside>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
