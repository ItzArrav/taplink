import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { AbuseForm } from "./abuse-form";

export const metadata: Metadata = {
  title: "Report abuse — TapLink",
  description:
    "Report a TapLink link or destination that is used for phishing, malware, spam or impersonation.",
};

export default function AbusePage() {
  return (
    <div className="overflow-x-clip">
      <SiteHeader />
      <main id="main">
        <section className="container-page py-12 sm:py-16">
          <div className="mx-auto max-w-2xl">
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-coral">
              Trust & safety
            </p>
            <h1 className="mt-3 text-balance font-display text-4xl leading-[0.98] text-ink sm:text-5xl">
              Report a link.
            </h1>
            <p className="mt-4 text-pretty text-sm leading-relaxed text-ink/60">
              TapLink is used by real businesses, but links can be abused. Send
              us the link and what happened; we can block the destination and
              disable the card.
            </p>
            <div className="mt-7">
              <AbuseForm />
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
