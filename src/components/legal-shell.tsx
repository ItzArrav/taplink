import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export function LegalShell({
  eyebrow,
  title,
  intro,
  updated,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <div className="overflow-x-clip">
      <SiteHeader />
      <main id="main">
        <section className="container-page py-12 sm:py-16">
          <div className="mx-auto max-w-2xl">
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-coral">
              {eyebrow}
            </p>
            <h1 className="mt-3 text-balance font-display text-4xl leading-[0.98] text-ink sm:text-5xl">
              {title}
            </h1>
            <p className="mt-4 text-pretty text-sm leading-relaxed text-ink/60">
              {intro}
            </p>
            <p className="mt-2 text-[0.68rem] font-semibold text-ink/35">
              Last updated {updated}
            </p>
            <div className="mt-8 space-y-6 text-sm leading-relaxed text-ink/65 [&_h2]:font-display [&_h2]:text-xl [&_h2]:text-ink [&_li]:mt-1 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
              {children}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
