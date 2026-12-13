import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import {
  CARD_RENEWAL_PRICE_INR,
  cardLicenseState,
  formatLicenseDate,
} from "@/lib/billing/card-license";
import { isRazorpayConfigured } from "@/lib/billing/razorpay";
import { RenewForm } from "./renew-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Renew your TapLink card",
  robots: { index: false, follow: false },
};

export default async function RenewCardPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const normalized = code.toLowerCase();

  const card = await prisma.card.findUnique({
    where: { code: normalized },
    select: {
      code: true,
      label: true,
      status: true,
      ownerId: true,
      renewsAt: true,
    },
  });

  if (!card || !card.ownerId || card.status === "unassigned") {
    notFound();
  }

  const state = cardLicenseState(card.renewsAt);
  const expiry = formatLicenseDate(card.renewsAt);
  const configured = isRazorpayConfigured();

  return (
    <main className="container-page flex min-h-[100dvh] max-w-lg flex-col justify-center py-10">
      <div className="overflow-hidden rounded-[2rem] border border-ink/10 bg-paper shadow-lift">
        <div className="relative overflow-hidden bg-forest-deep px-6 pb-12 pt-8 text-cream">
          <div className="pointer-events-none absolute inset-0 bg-dot-grid-light opacity-20" />
          <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-lime/15 blur-3xl" />
          <p className="relative text-[0.62rem] font-bold uppercase tracking-[0.18em] text-lime/70">
            Card renewal
          </p>
          <h1 className="relative mt-3 font-display text-4xl leading-tight">
            {state === "expired"
              ? "Keep your tap alive."
              : "Your card, renewed."}
          </h1>
        </div>

        <div className="px-6 py-6">
          <div className="rounded-2xl border border-ink/10 bg-cream/50 p-4">
            <p className="font-semibold text-ink">
              {card.label || "Your TapLink card"}
            </p>
            <p className="mt-0.5 font-mono text-xs text-ink/45">/c/{card.code}</p>
          </div>

          <div className="mt-4 text-sm leading-relaxed text-ink/60">
            {state === "expired" ? (
              <p>
                Free access ended on <strong className="text-ink">{expiry}</strong>
                . Renew for ₹{CARD_RENEWAL_PRICE_INR} a year to keep the same
                printed card working.
              </p>
            ) : state === "grace" ? (
              <p>
                The free period ended on{" "}
                <strong className="text-ink">{expiry}</strong>. You are in the
                grace window — renew now to avoid interruption.
              </p>
            ) : (
              <p>
                Active until <strong className="text-ink">{expiry}</strong>. You
                can renew early; the new year is added to the current expiry.
              </p>
            )}
          </div>

          <div className="mt-5 flex items-end justify-between rounded-2xl bg-forest-deep px-4 py-4 text-cream">
            <div>
              <p className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-cream/45">
                One year
              </p>
              <p className="mt-1 font-display text-4xl leading-none">
                ₹{CARD_RENEWAL_PRICE_INR}
              </p>
            </div>
            <p className="max-w-[9rem] text-right text-[0.68rem] leading-relaxed text-cream/50">
              Same card. Same QR. No reprint.
            </p>
          </div>

          <div className="mt-5">
            <RenewForm
              code={card.code}
              amount={CARD_RENEWAL_PRICE_INR}
              configured={configured}
            />
          </div>

          {!configured && (
            <p className="mt-3 text-center text-[0.68rem] leading-relaxed text-ink/40">
              Renewal payments are not enabled on this deployment yet. Ask the
              administrator to configure Razorpay, or contact support to renew
              manually.
            </p>
          )}
        </div>
      </div>

      <p className="mt-5 text-center text-[0.65rem] font-semibold text-ink/35">
        TapLink · one permanent tap
      </p>
    </main>
  );
}
