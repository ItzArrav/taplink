import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { DemoPlayground } from "@/components/demo/demo-playground";
import { Reveal } from "@/components/ui/reveal";
import { buttonClass } from "@/components/ui/styles";
import {
  ArrowRightIcon,
  CheckIcon,
  SparkleIcon,
} from "@/components/icons";
import { getAuthUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Interactive demo — build a tap that follows the business",
  description:
    "Try TapLink without signing up. Switch between café, clinic and retail presets, change redirect rules, and simulate an NFC/QR tap live.",
};

export default async function DemoPage() {
  const user = await getAuthUser();

  return (
    <div className="overflow-x-clip">
      <SiteHeader />

      <main id="main">
        <section className="relative">
          <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[34rem] ring-noise" />
          <div className="pointer-events-none absolute right-0 top-16 -z-10 h-72 w-72 bg-dot-grid opacity-60 [mask-image:radial-gradient(circle_at_center,black,transparent_70%)]" />

          <div className="container-page pb-8 pt-10 sm:pt-14">
            <Reveal>
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
                <div className="max-w-2xl">
                  <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-coral">
                    No signup · no card · no app
                  </p>
                  <h1 className="mt-3 text-balance font-display text-[2.7rem] leading-[0.98] tracking-[-0.04em] text-ink sm:text-5xl lg:text-6xl">
                    Try the tap before you print the card.
                  </h1>
                  <p className="mt-4 max-w-xl text-sm leading-relaxed text-ink/50 sm:text-base">
                    Three real business setups. Change a menu, end a sale, turn
                    on review mode — then simulate the tap and watch the same QR
                    resolve differently. When it feels right, carry the exact
                    setup into checkout.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.68rem] font-semibold text-ink/45">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckIcon className="h-3.5 w-3.5 text-forest" />
                    Time-based routing
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckIcon className="h-3.5 w-3.5 text-forest" />
                    Campaign fallbacks
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckIcon className="h-3.5 w-3.5 text-forest" />
                    Prefilled checkout
                  </span>
                </div>
              </div>
            </Reveal>

            <Reveal className="mt-8" delay={100}>
              <DemoPlayground isAuthenticated={Boolean(user)} />
            </Reveal>

            <Reveal className="mt-12" delay={140}>
              <div className="relative overflow-hidden rounded-[2rem] bg-forest-deep px-5 py-7 text-cream sm:px-8">
                <div className="pointer-events-none absolute inset-0 bg-dot-grid-light opacity-25" />
                <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-lime/10 blur-3xl" />
                <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-[0.62rem] font-bold uppercase tracking-[0.16em] text-lime/70">
                      <SparkleIcon className="h-3.5 w-3.5" />
                      Zero copy-paste
                    </p>
                    <h2 className="mt-2 max-w-xl text-balance font-display text-3xl leading-tight text-cream sm:text-4xl">
                      Your demo setup becomes your first live link.
                    </h2>
                    <p className="mt-2 max-w-lg text-xs leading-relaxed text-cream/50">
                      The preset, destination and rule config travel through
                      sign-in into Razorpay checkout. After the subscription is
                      confirmed, TapLink provisions the link automatically.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
                    <Link
                      href="/login?next=%2Fdashboard%3Fcheckout%3D1"
                      className={buttonClass("lime", "lg")}
                    >
                      Sign in to claim
                      <ArrowRightIcon className="h-4 w-4" />
                    </Link>
                    <Link
                      href="/#how-it-works"
                      className={buttonClass(
                        "dark-outline",
                        "lg",
                        "border-cream/20",
                      )}
                    >
                      How TapLink works
                    </Link>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
