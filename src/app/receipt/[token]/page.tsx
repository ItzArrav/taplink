import type { Metadata } from "next";
import { unstable_noStore as noStore } from "next/cache";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { ReceiptActions } from "@/components/dine/receipt-actions";
import { PAYMENT_LABELS, ReceiptTicket } from "@/components/dine/receipt-ticket";
import { clientIpFromHeaders } from "@/lib/device";
import { formatDateTime, formatMoney } from "@/lib/format";
import { getBillByPublicToken } from "@/lib/dine-service";
import { checkRateLimit, hashRateLimitKey } from "@/lib/rate-limit";

export const metadata: Metadata = {
  title: "Receipt | TapLink",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-forest-deep/5 px-4 py-3">
      <p className="text-[0.58rem] font-bold uppercase tracking-[0.14em] text-ink/35">
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold text-ink">{value}</p>
    </div>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-ink/45">{label}</span>
      <span>{value}</span>
    </div>
  );
}

export default async function PublicReceiptPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  noStore();
  const { token } = await params;
  const headerStore = await headers();
  const ip = clientIpFromHeaders(headerStore);
  const rate = await checkRateLimit(
    `receipt:${hashRateLimitKey(ip)}`,
    { limit: 90, windowSeconds: 60, prefix: "receipt" },
  );
  if (!rate.success) notFound();

  const bill = await getBillByPublicToken(token);

  if (!bill) notFound();

  const itemCount = bill.items_snapshot.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );
  const paymentLabel = PAYMENT_LABELS[bill.payment_method] ?? bill.payment_method;

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b border-ink/10 bg-cream/80">
        <div className="container-page flex h-20 items-center justify-between gap-4">
          <Logo />
          <span className="rounded-full border border-ink/10 bg-white/60 px-3 py-1.5 text-[0.62rem] font-bold uppercase tracking-[0.14em] text-ink/45">
            Secure receipt link
          </span>
        </div>
      </header>

      <main className="container-page py-10 sm:py-16">
        <article className="mx-auto max-w-2xl overflow-hidden rounded-[2rem] border border-ink/10 bg-paper/95 shadow-soft">
          <div className="bg-forest-deep px-6 py-7 text-cream sm:px-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-lime/80">
                  Payment receipt
                </p>
                <h1 className="mt-2 font-display text-4xl text-cream">
                  {bill.venue_name}
                </h1>
                <p className="mt-2 text-sm text-cream/55">
                  Table {bill.table_name} · Bill #{bill.bill_number}
                </p>
              </div>
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-lime px-3 py-1.5 text-[0.66rem] font-bold uppercase tracking-[0.12em] text-forest-deep">
                ✓ Paid
              </span>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <div className="grid gap-3 sm:grid-cols-3">
              <MetaItem
                label="Settled"
                value={formatDateTime(bill.settled_at)}
              />
              <MetaItem label="Payment" value={paymentLabel} />
              <MetaItem label="Items" value={String(itemCount)} />
            </div>

            <div className="mt-6 overflow-hidden rounded-2xl border border-ink/10">
              <div className="flex items-center justify-between bg-ink/[0.03] px-4 py-2.5 text-[0.62rem] font-bold uppercase tracking-[0.14em] text-ink/40">
                <span>Items ({itemCount})</span>
                <span>Amount</span>
              </div>

              <div className="divide-y divide-ink/5">
                {bill.items_snapshot.map((item, index) => (
                  <div
                    key={`${item.order_no}-${index}`}
                    className="flex items-start justify-between gap-4 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">
                        <span className="mr-1.5 text-ink/40">
                          {item.quantity}×
                        </span>
                        {item.name}
                      </p>
                      {item.notes && (
                        <p className="mt-0.5 text-[0.65rem] italic leading-relaxed text-coral-deep/70">
                          {item.notes}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-ink/45">
                      {formatMoney(item.price * item.quantity, bill.currency)}
                    </span>
                  </div>
                ))}

                {bill.items_snapshot.length === 0 && (
                  <p className="px-4 py-6 text-center text-sm text-ink/40">
                    No items on this bill.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <div className="w-full max-w-xs space-y-2 text-sm">
                <TotalRow
                  label="Subtotal"
                  value={formatMoney(bill.subtotal, bill.currency)}
                />
                <TotalRow
                  label="Tax"
                  value={formatMoney(bill.tax_amount, bill.currency)}
                />
                <TotalRow
                  label="Discount"
                  value={formatMoney(bill.discount_amount, bill.currency)}
                />
                <div className="flex items-center justify-between border-t border-ink/10 pt-3">
                  <span className="text-xs font-bold uppercase tracking-[0.12em] text-ink/35">
                    Total
                  </span>
                  <span className="font-display text-2xl text-ink">
                    {formatMoney(bill.grand_total, bill.currency)}
                  </span>
                </div>
              </div>
            </div>

            <ReceiptActions
              downloadHref={`/receipt/${bill.public_token}/download`}
            />

            <a
              href={bill.google_review_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-[#f2dfa6] bg-[#fff8e1] px-5 py-3 text-sm font-bold text-[#6d5410] transition hover:border-[#e2c978] hover:bg-[#fff2c7]"
            >
              ⭐ Leave a Google Review
            </a>

            <p className="mt-4 text-center text-[0.65rem] leading-relaxed text-ink/35">
              This link is permanent. Keep it for your records or download the
              receipt above.
            </p>
          </div>
        </article>
      </main>

      <div className="print-root">
        <ReceiptTicket
          bill={bill}
          venueName={bill.venue_name}
          tableName={bill.table_name}
          currency={bill.currency}
        />
      </div>
    </div>
  );
}
