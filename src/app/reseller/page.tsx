import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { requireProfile } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { cardLicenseState, formatLicenseDate } from "@/lib/billing/card-license";
import { buttonClass, inputClass } from "@/components/ui/styles";
import { generateResellerCards } from "./actions";

export const metadata: Metadata = {
  title: "Reseller",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function ResellerPage() {
  const { profile } = await requireProfile();

  if (profile.role !== "reseller" && profile.role !== "superadmin") {
    redirect("/dashboard");
  }

  const cards = await prisma.card.findMany({
    where: { resellerId: profile.id },
    orderBy: { createdAt: "desc" },
    take: 300,
    include: {
      owner: { select: { email: true } },
    },
  });

  const unassigned = cards.filter((card) => !card.ownerId).length;
  const claimed = cards.length - unassigned;

  return (
    <div className="min-h-screen bg-cream">
      <AppHeader profile={profile} />
      <main id="main" className="container-page py-8">
        <p className="text-[0.66rem] font-bold uppercase tracking-[0.18em] text-coral">
          Reseller
        </p>
        <h1 className="mt-2 font-display text-4xl leading-none text-ink sm:text-5xl">
          Your cards.
        </h1>
        <p className="mt-2 text-sm text-ink/45">
          {cards.length} cards · {unassigned} ready to hand out · {claimed}{" "}
          claimed by customers
        </p>

        <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_0.42fr] lg:items-start">
          <div className="space-y-2">
            {cards.length === 0 ? (
              <div className="rounded-[1.5rem] border border-ink/10 bg-paper/80 p-8 text-center text-sm text-ink/45">
                No cards yet. Generate your first batch.
              </div>
            ) : (
              cards.map((card) => {
                const license = cardLicenseState(card.renewsAt);
                return (
                  <div
                    key={card.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-paper/80 p-4"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-sm text-ink">/c/{card.code}</p>
                      <p className="mt-0.5 truncate text-xs text-ink/45">
                        {card.owner?.email ??
                          "Unassigned — give it to a customer"}
                      </p>
                      <p className="mt-0.5 text-[0.65rem] text-ink/35">
                        {card.label ?? "No label"} · {license} · until{" "}
                        {formatLicenseDate(card.renewsAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={
                          card.ownerId
                            ? "rounded-full bg-forest/10 px-2.5 py-1 text-[0.6rem] font-bold uppercase tracking-[0.08em] text-forest"
                            : "rounded-full bg-sand/70 px-2.5 py-1 text-[0.6rem] font-bold uppercase tracking-[0.08em] text-ink/55"
                        }
                      >
                        {card.ownerId ? "claimed" : "unassigned"}
                      </span>
                      <a
                        href={`/api/cards/${card.id}/qr?format=png&download=1`}
                        className={buttonClass("secondary", "sm")}
                      >
                        QR
                      </a>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="space-y-4">
            <form
              action={generateResellerCards}
              className="rounded-[1.5rem] border border-ink/10 bg-paper/80 p-5"
            >
              <p className="font-display text-2xl text-ink">Generate cards</p>
              <p className="mt-1 text-xs leading-relaxed text-ink/45">
                Cards start unassigned. The customer scans, signs in, and claims
                one.
              </p>
              <label htmlFor="quantity" className="mt-4 block text-[0.68rem] font-bold uppercase tracking-[0.12em] text-ink/45">
                Quantity
              </label>
              <input
                id="quantity"
                name="quantity"
                type="number"
                min="1"
                max="50"
                defaultValue="10"
                className={`${inputClass} mt-1`}
              />
              <button className={buttonClass("primary", "md", "mt-3 w-full")}>
                Generate
              </button>
            </form>

            <Link
              href="/shop"
              className={buttonClass("secondary", "md", "w-full")}
            >
              Order hardware stock
            </Link>
            <p className="text-center text-[0.68rem] text-ink/35">
              Wholesale pricing is applied on the invoice.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
