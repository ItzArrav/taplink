import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { SiteFooter } from "@/components/site-footer";
import { TapCardVisual } from "@/components/tap-card";
import { LoginForm } from "@/components/auth/login-form";
import { isEmailDeliveryConfigured } from "@/lib/notifications";
import { isGoogleAuthConfigured } from "@/lib/google-auth";
import { CheckIcon, ShieldIcon } from "@/components/icons";
import { getAuthUser } from "@/lib/auth";
import { buildShortUrl, getConfiguredBaseUrl } from "@/lib/app-url";
import { sanitizeNextPath } from "@/lib/safe-next";

const appBase = getConfiguredBaseUrl() ?? "https://taplink.app";
const demoShortUrl = buildShortUrl(appBase, "lumen");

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
          className="text-xs font-semibold text-ink/40 transition hover:text-ink"
        >
          Back to home
        </Link>
      </div>

      <main id="main" className="container-page flex flex-1 items-center py-8 sm:py-12">
        <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-2xl border border-ink/10 bg-paper lg:grid-cols-[1fr_0.92fr]">
          <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-12">
            <div className="mx-auto w-full max-w-md">
              <p className="font-mono text-xs text-ink/40">Owner sign in</p>
              <h1 className="mt-3 text-balance text-3xl leading-tight text-ink sm:text-4xl">
                Sign in to TapLink.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-ink/55">
                Change your destination, check your scans, or claim a card
                that&apos;s waiting for you.
              </p>

              <div className="mt-8">
                <LoginForm
                  next={next}
                  initialError={initialError}
                  emailEnabled={isEmailDeliveryConfigured()}
                  passwordEnabled={
                    process.env.NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN === "true"
                  }
                  googleEnabled={isGoogleAuthConfigured()}
                />
              </div>

              <p className="mt-5 text-center text-xs text-ink/45">
                Restaurant staff?{" "}
                <Link
                  href="/staff/login"
                  className="font-medium text-forest transition hover:text-forest-deep"
                >
                  Sign in with password or PIN
                </Link>
              </p>

              <div className="mt-7 flex items-start gap-3 border-t border-ink/10 pt-5">
                <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
                <p className="text-xs leading-relaxed text-ink/50">
                  Only you can see your cards and scan data. Access is tied to
                  your private sign-in session.
                </p>
              </div>
            </div>
          </div>

          <aside className="relative hidden border-l border-ink/10 bg-cream/60 p-10 lg:flex lg:flex-col lg:justify-between xl:p-12">
            <div>
              <p className="font-mono text-xs text-ink/40">Built for the counter</p>
              <p className="mt-4 max-w-sm text-[1.9rem] font-medium leading-[1.1] tracking-[-0.025em] text-ink">
                Print the card once. Point it anywhere.
              </p>
            </div>

            <div className="my-8 max-w-sm">
              <TapCardVisual
                code="lumen"
                qrValue={demoShortUrl}
                label="Tap to open the live demo"
              />
            </div>

            <div className="space-y-2.5">
              {[
                "Google Review flow ready on day one",
                "Live scans without slowing the redirect",
                "Change the link from any phone",
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2.5 text-sm text-ink/60"
                >
                  <CheckIcon className="h-3.5 w-3.5 shrink-0 text-forest" />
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
