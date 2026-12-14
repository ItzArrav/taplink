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
          <div className="container-page pb-16 pt-10 sm:pt-14">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-coral">
                Hardware
              </p>
              <h1 className="mt-3 text-balance text-3xl leading-tight tracking-[-0.02em] text-ink sm:text-4xl">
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
                <div className="rounded-xl border border-ink/10 bg-paper p-8 text-center shadow-sm">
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
