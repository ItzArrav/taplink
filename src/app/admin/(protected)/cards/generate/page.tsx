import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminProfile } from "@/lib/auth";
import { GenerateForm } from "@/app/admin/(protected)/cards/generate/generate-form";
import {
  ArrowRightIcon,
  DownloadIcon,
  NfcIcon,
  QrCodeIcon,
  ShieldIcon,
  SparkleIcon,
} from "@/components/icons";
import { buttonClass, cardClass } from "@/components/ui/styles";

export const metadata: Metadata = {
  title: "Generate cards",
  robots: { index: false, follow: false },
};

export default async function GenerateCardsPage() {
  await requireAdminProfile();

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[0.66rem] font-bold uppercase tracking-[0.18em] text-coral">
            Manufacturing
          </p>
          <h1 className="mt-2 font-display text-4xl leading-none text-ink sm:text-5xl">
            Print a new batch.
          </h1>
          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-ink/45">
            Generate sequential card numbers for blank NFC + QR cards. Download
            the QR assets with the number printed underneath, then program the
            NFC chips with the matching short URLs.
          </p>
        </div>
        <Link
          href="/admin/cards"
          className={buttonClass("secondary", "sm", "self-start")}
        >
          View all cards
          <ArrowRightIcon className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="mt-7 grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        <GenerateForm />

        <aside className="space-y-4">
          <div className={cardClass + " p-5 sm:p-6"}>
            <h2 className="font-display text-2xl text-ink">The workflow</h2>
            <div className="mt-5 space-y-5">
              {[
                {
                  icon: <QrCodeIcon className="h-4 w-4" />,
                  title: "Generate numbers",
                  body: "A sequential card number is assigned to every card.",
                },
                {
                  icon: <NfcIcon className="h-4 w-4" />,
                  title: "Print & program",
                  body: "Download the QR artwork and write the short URL to each NFC tag.",
                },
                {
                  icon: <SparkleIcon className="h-4 w-4" />,
                  title: "Let owners claim",
                  body: "An owner visits /c/code, signs in, and attaches the card to their account.",
                },
              ].map((step, index) => (
                <div key={step.title} className="flex gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-forest/10 text-forest">
                    {step.icon}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-ink/70">
                      <span className="mr-1.5 font-mono text-[0.6rem] text-ink/25">
                        0{index + 1}
                      </span>
                      {step.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-ink/40">
                      {step.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] bg-forest-deep p-5 text-cream sm:p-6">
            <ShieldIcon className="h-5 w-5 text-lime" />
            <h2 className="mt-3 font-display text-xl text-cream">
              Numbers stay unique.
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-cream/45">
              Batches continue from the highest issued number, or from the
              starting number you choose. Legacy alphanumeric cards keep working.
            </p>
            <p className="mt-4 text-[0.6rem] font-bold uppercase tracking-[0.12em] text-cream/30">
              Format
            </p>
            <p className="mt-1 break-all font-mono text-[0.68rem] text-lime/80">
              001 · 002 · 521 · 522
            </p>
          </div>

          <div className={cardClass + " p-5 sm:p-6"}>
            {/* A plain anchor keeps the CSV response as a download. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/api/admin/cards/export"
              className={buttonClass("secondary", "md", "w-full")}
            >
              <DownloadIcon className="h-4 w-4" />
              Export all short URLs
            </a>
            <p className="mt-2.5 text-center text-[0.65rem] leading-relaxed text-ink/35">
              CSV includes code, short URL, status, owner and destination.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
