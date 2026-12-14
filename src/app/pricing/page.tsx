import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PricingSection } from "@/components/pricing-section";

export const metadata: Metadata = {
  title: "Pricing — TapLink",
  description:
    "Simple pricing for NFC + QR cards, restaurant table ordering, renewals, hardware and reseller partnerships.",
};

export default function PricingPage() {
  return (
    <div className="overflow-x-clip">
      <SiteHeader />
      <main id="main" className="pt-10 sm:pt-14">
        <PricingSection />
      </main>
      <SiteFooter />
    </div>
  );
}
