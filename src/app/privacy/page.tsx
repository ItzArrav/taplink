import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell } from "@/components/legal-shell";
import {
  LEGAL_ADDRESS,
  LEGAL_ENTITY,
  SUPPORT_EMAIL,
  SUPPORT_WHATSAPP,
  supportWhatsAppUrl,
} from "@/lib/contact";

export const metadata: Metadata = {
  title: "Privacy — TapLink",
  description: "How TapLink collects, uses and retains account and scan data.",
};

export default function PrivacyPage() {
  return (
    <LegalShell
      eyebrow="Trust"
      title="Privacy."
      intro="TapLink stores what a business needs to run its cards and table service. This page explains what we collect and how to get it removed."
      updated="18 December 2026"
    >
      <section>
        <h2>Who is responsible</h2>
        <p>
          {LEGAL_ENTITY !== "TapLink"
            ? `${LEGAL_ENTITY} operates TapLink in India.`
            : "TapLink is operated in India."}
          {LEGAL_ADDRESS ? ` Registered address: ${LEGAL_ADDRESS}.` : ""} For
          privacy requests, contact{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="font-semibold text-forest underline"
          >
            {SUPPORT_EMAIL}
          </a>
          {supportWhatsAppUrl() && SUPPORT_WHATSAPP ? (
            <>
              {" "}
              or message{" "}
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
        <h2 className="text-ink">What we collect</h2>
        <ul>
          <li>Account email, hashed password (if used), role and session metadata.</li>
          <li>Cards, destinations, labels, vCard/hub profiles and license dates.</li>
          <li>Scan events: time, device type, country and user agent.</li>
          <li>Restaurant data you enter: menu, tables, orders, bills, guest names/phones when supplied.</li>
          <li>Hardware orders: contact, shipping address and order items.</li>
        </ul>
      </section>

      <section>
        <h2>Why we use it</h2>
        <ul>
          <li>To redirect taps, show menus and run the dashboard you signed up for.</li>
          <li>To show scan analytics and renew card licenses.</li>
          <li>To deliver orders, support and security notices.</li>
        </ul>
      </section>

      <section>
        <h2>Retention</h2>
        <p>
          Scan events are kept for analytics and can be deleted on request.
          Account data stays while the account is active. When an account is
          closed, business data is deleted within 30 days unless law requires us
          to keep an invoice or record.
        </p>
      </section>

      <section>
        <h2>Your choices</h2>
        <ul>
          <li>
            Download your data from{" "}
            <Link href="/account/security" className="font-semibold text-forest underline">
              account security
            </Link>
            .
          </li>
          <li>
            Report an abusive link through the{" "}
            <Link href="/abuse" className="font-semibold text-forest underline">
              abuse form
            </Link>
            .
          </li>
          <li>Ask for deletion or correction through the same form; we verify ownership first.</li>
        </ul>
      </section>

      <section>
        <h2>Processors</h2>
        <p>
          We use hosting, database, email, payment and analytics providers to run
          TapLink. They process data only to provide those services. Payment card
          data is handled by Razorpay; TapLink does not store card numbers.
        </p>
      </section>

      <section>
        <h2>Security</h2>
        <p>
          Sessions are HttpOnly, passwords are hashed, access is scoped to the
          owning account, and destinations are checked for abuse. No system is
          perfect; report a concern through the abuse form and we will respond.
        </p>
      </section>
    </LegalShell>
  );
}
