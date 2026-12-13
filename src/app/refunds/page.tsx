import type { Metadata } from "next";
import { LegalShell } from "@/components/legal-shell";

export const metadata: Metadata = {
  title: "Refunds — TapLink",
  description: "Cancellation and refund rules for TapLink subscriptions and hardware.",
};

export default function RefundsPage() {
  return (
    <LegalShell
      eyebrow="Billing"
      title="Cancellations & refunds."
      intro="Plain rules for plans, yearly card renewals and hardware orders."
      updated="13 December 2026"
    >
      <section>
        <h2>Subscriptions</h2>
        <p>
          You can cancel a plan at any time from the dashboard; it stays active
          until the end of the paid period. We do not automatically refund a
          partial month, but if you were charged after cancelling, contact
          support and we will correct it.
        </p>
      </section>

      <section>
        <h2>Yearly card renewals</h2>
        <p>
          A ₹50 renewal adds one year from the current expiry. If a renewal was
          charged twice or for the wrong card, contact support within 7 days and
          we will reverse the duplicate.
        </p>
      </section>

      <section>
        <h2>Hardware</h2>
        <p>
          Hardware is made or configured to order. Report damaged or defective
          items within 7 days of delivery for a replacement. Custom-printed or
          programmed cards cannot be returned unless they are faulty. Shipping
          charges are not refunded unless the fault is ours.
        </p>
      </section>

      <section>
        <h2>How to request</h2>
        <p>
          Use the support contact on your invoice or dashboard with the order or
          payment reference. We aim to respond within two business days and to
          process approved refunds within 5–7 business days to the original
          payment method.
        </p>
      </section>
    </LegalShell>
  );
}
