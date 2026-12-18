import type { Metadata } from "next";
import { LegalShell } from "@/components/legal-shell";
import {
  LEGAL_ADDRESS,
  LEGAL_ENTITY,
  SUPPORT_EMAIL,
  SUPPORT_WHATSAPP,
  supportWhatsAppUrl,
} from "@/lib/contact";

export const metadata: Metadata = {
  title: "Terms — TapLink",
  description: "The rules for using TapLink cards, links and restaurant tools.",
};

export default function TermsPage() {
  return (
    <LegalShell
      eyebrow="Legal"
      title="Terms of use."
      intro="These terms cover TapLink accounts, dynamic links, restaurant tools and hardware orders."
      updated="18 December 2026"
    >
      <section>
        <h2>Who we are</h2>
        <p>
          TapLink is operated in India{LEGAL_ENTITY !== "TapLink" ? ` by ${LEGAL_ENTITY}` : ""}.
          {LEGAL_ADDRESS ? ` Registered address: ${LEGAL_ADDRESS}.` : ""} For
          support, billing or legal notices, email{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="font-semibold text-forest underline"
          >
            {SUPPORT_EMAIL}
          </a>
          {supportWhatsAppUrl() && SUPPORT_WHATSAPP ? (
            <>
              {" "}
              or message us on{" "}
              <a
                href={supportWhatsAppUrl() ?? undefined}
                className="font-semibold text-forest underline"
                target="_blank"
                rel="noreferrer"
              >
                WhatsApp {SUPPORT_WHATSAPP}
              </a>
            </>
          ) : null}
          .
        </p>
      </section>
      <section>
        <h2>Your account</h2>
        <p>
          You are responsible for the activity on your account and for keeping
          your sign-in method secure. Accounts are for one business unless a
          reseller agreement says otherwise. Do not share sessions or resell
          access without an agreement.
        </p>
      </section>

      <section>
        <h2>Acceptable use</h2>
        <ul>
          <li>No phishing, malware, fraud, impersonation or illegal content.</li>
          <li>No misleading destinations, fake reviews or adult content aimed at minors.</li>
          <li>Do not attempt to bypass rate limits, licensing or access controls.</li>
          <li>We may disable a link or card and preserve evidence when abuse is reported.</li>
        </ul>
      </section>

      <section>
        <h2>Plans, renewals and hardware</h2>
        <p>
          Subscriptions renew until cancelled. Cards include an initial free
          period, after which a yearly renewal keeps the destination live.
          Hardware orders are confirmed by our team before dispatch; stock,
          shipping and taxes may change the final invoice. Prices shown in the
          shop are indicative until confirmed.
        </p>
      </section>

      <section>
        <h2>Availability</h2>
        <p>
          We aim for high availability but do not promise uninterrupted service.
          We may change features, limits or providers. Where a change materially
          reduces a paid plan, we will give notice and a reasonable remedy.
        </p>
      </section>

      <section>
        <h2>Liability</h2>
        <p>
          To the extent permitted by law, our liability is limited to the amount
          you paid TapLink in the three months before a claim. We are not liable
          for lost profits, lost data or third-party platform decisions (for
          example Google review removal or aggregator suspensions).
        </p>
      </section>

      <section>
        <h2>Changes and law</h2>
        <p>
          We may update these terms; continued use after the effective date means
          you accept the update. These terms are governed by the laws of India,
          with courts in the operator’s registered location.
        </p>
      </section>
    </LegalShell>
  );
}
