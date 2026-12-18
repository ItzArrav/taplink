import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { DemoPlayground } from "@/components/demo/demo-playground";
import { isDemoPresetId } from "@/lib/demo/presets";
import { isEmailDeliveryConfigured } from "@/lib/notifications";
import { buttonClass } from "@/components/ui/styles";
import {
  ArrowRightIcon,
  CheckIcon,
  SparkleIcon,
} from "@/components/icons";

export const metadata: Metadata = {
  title: "Interactive demo — build a tap that follows the business",
  description:
    "Try TapLink without signing up. Switch between cafe, clinic and retail presets, change redirect rules, and simulate an NFC/QR tap live.",
};

export default async function DemoPage({
  searchParams,
}: {
  searchParams: Promise<{ preset?: string }>;
}) {
  const params = await searchParams;
  const initialPreset = isDemoPresetId(params.preset) ? params.preset : "cafe";

  return (
    <div className="overflow-x-clip">
      <SiteHeader />

      <main id="main">
        <section className="relative">

          <div className="container-page pb-8 pt-10 sm:pt-14">
            <div>
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
                <div className="max-w-2xl">
                  <p className="text-xs font-semibold text-coral">
                    No signup · no card · no app
                  </p>
                  <h1 className="mt-3 text-balance text-3xl leading-tight tracking-[-0.02em] text-ink sm:text-4xl">
                    Try the tap before you print the card.
                  </h1>
                  <p className="mt-4 max-w-xl text-sm leading-relaxed text-ink/50 sm:text-base">
                    Three real business setups. Change a menu, end a sale, turn
                    on review mode — then simulate the tap and watch the same QR
                    resolve differently. When it feels right, carry the exact
                    setup into checkout.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-ink/45">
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
            </div>

            <div className="mt-8">
              <DemoPlayground
                emailEnabled={isEmailDeliveryConfigured()}
                initialPreset={initialPreset}
              />
            </div>

            <div className="mt-12">
              <div className="relative overflow-hidden rounded-xl bg-forest-deep px-5 py-7 text-cream sm:px-8">
                <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-[0.7rem] font-semibold text-lime/70">
                      <SparkleIcon className="h-3.5 w-3.5" />
                      Zero copy-paste
                    </p>
                    <h2 className="mt-2 max-w-xl text-balance text-3xl leading-tight text-cream sm:text-4xl">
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
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
