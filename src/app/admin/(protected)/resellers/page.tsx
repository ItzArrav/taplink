import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireAdminProfile } from "@/lib/auth";
import { buttonClass, inputClass, labelClass } from "@/components/ui/styles";
import { formatDate } from "@/lib/format";
import { createReseller, generateResellerCards } from "./actions";
import { isEmailDeliveryConfigured } from "@/lib/notifications";

export const metadata: Metadata = {
  title: "Resellers",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminResellersPage() {
  await requireAdminProfile();

  const resellers = await prisma.user.findMany({
    where: { role: "reseller" },
    orderBy: { createdAt: "desc" },
  });

  const cardCounts = await prisma.card.groupBy({
    by: ["resellerId"],
    where: { resellerId: { in: resellers.map((reseller) => reseller.id) } },
    _count: { _all: true },
  });
  const countByReseller = new Map(
    cardCounts.map((row) => [row.resellerId, row._count._all]),
  );

  return (
    <div className="py-2">
      <p className="text-[0.66rem] font-semibold text-coral">
        Partner programme
      </p>
      <h1 className="mt-2 text-2xl leading-tight text-ink sm:text-3xl">
        Resellers
      </h1>
      <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-ink/45">
        Create a partner account, generate stock cards under it, and let them
        hand cards to their own customers.{" "}
        {isEmailDeliveryConfigured()
          ? "Resellers sign in with a magic link."
          : "Resellers sign in with their email and password."}
      </p>

      <div className="mt-6 grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <form
          action={createReseller}
          className="rounded-lg border border-ink/10 bg-paper/80 p-5"
        >
          <label htmlFor="email" className={labelClass}>
            Reseller email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            className={inputClass}
            placeholder="partner@printshop.com"
            required
          />
          <p className="mt-2 text-xs leading-relaxed text-ink/40">
            Existing accounts are promoted to the reseller role.
          </p>
          <button className={buttonClass("primary", "md", "mt-4 w-full")}>
            Create reseller
          </button>
        </form>

        <div className="rounded-lg border border-ink/10 bg-cream/40 p-5">
          <p className="text-[0.7rem] font-semibold text-ink/35">
            How it works
          </p>
          <ol className="mt-3 space-y-2 text-xs leading-relaxed text-ink/55">
            <li>1. Create the partner account by email.</li>
            <li>2. Generate cards under the partner from this page.</li>
            <li>3. The partner hands them out; customers claim by scanning.</li>
            <li>4. Wholesale hardware is invoiced separately.</li>
          </ol>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {resellers.length === 0 ? (
          <div className="rounded-lg border border-ink/10 bg-paper/70 p-8 text-center text-sm text-ink/45">
            No resellers yet.
          </div>
        ) : (
          resellers.map((reseller) => (
            <div
              key={reseller.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ink/10 bg-paper/80 p-4"
            >
              <div>
                <p className="text-sm font-semibold text-ink">{reseller.email}</p>
                <p className="mt-0.5 text-xs text-ink/45">
                  {countByReseller.get(reseller.id) ?? 0} cards · joined{" "}
                  {formatDate(reseller.createdAt.toISOString())}
                </p>
              </div>
              <form
                action={generateResellerCards}
                className="flex items-center gap-2"
              >
                <input type="hidden" name="resellerId" value={reseller.id} />
                <input
                  name="quantity"
                  type="number"
                  min="1"
                  max="100"
                  defaultValue="10"
                  aria-label="Quantity"
                  className="w-20 rounded-full border border-ink/15 bg-white/80 px-3 py-2 text-sm text-ink outline-none"
                />
                <button className={buttonClass("secondary", "sm")}>
                  Generate cards
                </button>
              </form>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
