import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { isRazorpayConfigured } from "@/lib/billing/razorpay";
import { listHardwareProducts } from "@/lib/hardware";
import { ShopForm } from "./shop-form";

export const metadata: Metadata = {
  title: "Hardware — NFC cards, standees and keychains",
  description:
    "Order TapLink NFC cards, table standees and keychain tags. Bulk and reseller pricing available.",
};

export const dynamic = "force-dynamic";

export default async function ShopPage() {
  const products = await listHardwareProducts();

  return (
    <div className="overflow-x-clip">
      <SiteHeader />

      <main id="main">
        <section className="relative">
          <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem] ring-noise" />
          <div className="container-page pb-16 pt-10 sm:pt-14">
            <div className="max-w-2xl">
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-coral">
                Hardware
              </p>
              <h1 className="mt-3 text-balance font-display text-[2.7rem] leading-[0.98] tracking-[-0.04em] text-ink sm:text-5xl">
                The tap is the easy part. We ship the rest.
              </h1>
              <p className="mt-4 max-w-xl text-pretty text-sm leading-relaxed text-ink/60 sm:text-base">
                NFC cards, table standees and keychain tags, programmed with a
                permanent TapLink code. Pick what you need, we confirm stock and
                shipping before dispatch.
              </p>
            </div>

            <div className="mt-9">
              {products.length > 0 ? (
                <ShopForm
                  products={products}
                  paymentConfigured={isRazorpayConfigured()}
                />
              ) : (
                <div className="rounded-[2rem] border border-ink/10 bg-paper p-8 text-center shadow-soft">
                  <p className="text-sm text-ink/55">
                    The hardware shop is opening soon. Ask about bulk cards and
                    standees in the meantime.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
