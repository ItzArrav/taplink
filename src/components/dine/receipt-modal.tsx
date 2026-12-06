"use client";

import { SessionBill } from "@/types/database";
import { buttonClass } from "@/components/ui/styles";
import { formatMoney } from "@/lib/format";
import { PAYMENT_LABELS, ReceiptTicket } from "./receipt-ticket";

function normalizePhone(phone?: string | null) {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (!digits) return null;
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function receiptText({
  bill,
  venueName,
  tableName,
  currency,
  receiptUrl,
}: {
  bill: SessionBill;
  venueName: string;
  tableName: string;
  currency: string;
  receiptUrl: string;
}) {
  const lines = [
    `${venueName}`,
    `Bill #${bill.bill_number}`,
    `Table: ${tableName}`,
    "",
    "Items:",
    ...bill.items_snapshot.map(
      (item) =>
        `${item.quantity}× ${item.name} — ${formatMoney(
          item.price * item.quantity,
          currency,
        )}`,
    ),
    "",
    `Subtotal: ${formatMoney(bill.subtotal, currency)}`,
    `Tax: ${formatMoney(bill.tax_amount, currency)}`,
    `Discount: ${formatMoney(bill.discount_amount, currency)}`,
    `Total: ${formatMoney(bill.grand_total, currency)}`,
    `Paid via ${PAYMENT_LABELS[bill.payment_method]}`,
    "",
    `Receipt: ${receiptUrl}`,
    "Thank you!",
  ];

  return lines.join("\n");
}

export function ReceiptModal({
  bill,
  venueName,
  tableName,
  currency,
  guestPhone,
  onClose,
  onRevoke,
  revoking = false,
}: {
  bill: SessionBill;
  venueName: string;
  tableName: string;
  currency: string;
  guestPhone?: string | null;
  onClose: () => void;
  onRevoke?: () => void;
  revoking?: boolean;
}) {
  const receiptPath = `/receipt/${bill.public_token}`;
  const receiptUrl =
    typeof window === "undefined"
      ? receiptPath
      : `${window.location.origin}${receiptPath}`;

  const message = receiptText({
    bill,
    venueName,
    tableName,
    currency,
    receiptUrl,
  });

  const phone = normalizePhone(guestPhone);
  const whatsappUrl = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-ink/55 p-4 backdrop-blur-sm">
      <div className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-y-auto overscroll-contain rounded-[2rem] border border-ink/10 bg-cream p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.16em] text-coral">
              Final bill
            </p>
            <h2 className="mt-1 font-display text-3xl text-ink">
              Bill #{bill.bill_number}
            </h2>
            <p className="mt-1 text-sm text-ink/45">
              {venueName} · {tableName}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-ink/10 bg-paper text-xl text-ink/50 transition hover:text-ink"
            aria-label="Close receipt"
          >
            ×
          </button>
        </div>

        <div className="mt-5 grid gap-3 rounded-[1.5rem] border border-ink/10 bg-paper/90 p-4 sm:grid-cols-[1.2fr_0.8fr] sm:p-5">
          <div>
            <p className="text-[0.6rem] font-bold uppercase tracking-[0.16em] text-ink/35">
              Items
            </p>
            <div className="mt-2 space-y-2">
              {bill.items_snapshot.map((item, index) => (
                <div
                  key={`${item.order_no}-${index}`}
                  className="flex items-start justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      <span className="mr-1.5 text-ink/40">
                        {item.quantity}×
                      </span>
                      {item.name}
                    </p>
                    {item.notes && (
                      <p className="mt-0.5 pl-5 text-[0.65rem] italic leading-relaxed text-coral-deep/70">
                        {item.notes}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-ink/45">
                    {formatMoney(item.price * item.quantity, currency)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-forest-deep/5 p-4 text-ink">
            <div className="flex items-center justify-between text-sm">
              <span className="text-ink/45">Subtotal</span>
              <span>{formatMoney(bill.subtotal, currency)}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="text-ink/45">Tax</span>
              <span>{formatMoney(bill.tax_amount, currency)}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="text-ink/45">Discount</span>
              <span>{formatMoney(bill.discount_amount, currency)}</span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-ink/10 pt-3">
              <span className="text-xs font-bold uppercase tracking-[0.12em] text-ink/35">
                Total
              </span>
              <span className="font-display text-2xl text-ink">
                {formatMoney(bill.grand_total, currency)}
              </span>
            </div>
            <p className="mt-3 text-xs font-semibold text-forest">
              Paid via {PAYMENT_LABELS[bill.payment_method]}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => window.print()}
            className={buttonClass("primary", "md", "flex-1")}
          >
            🖨 Print receipt
          </button>
          <a
            href={`${receiptUrl}/download`}
            className={buttonClass("secondary", "md", "flex-1")}
          >
            ⬇ Download
          </a>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClass("lime", "md", "flex-1")}
          >
            Share on WhatsApp
          </a>
          {onRevoke && (
            <button
              type="button"
              onClick={onRevoke}
              disabled={revoking}
              className={buttonClass("danger", "md", "flex-1")}
            >
              {revoking ? "Revoking…" : "Revoke link"}
            </button>
          )}
        </div>

        <p className="mt-3 text-center text-[0.65rem] text-ink/35">
          Receipt link: {receiptUrl}
        </p>
      </div>

      <div className="print-root">
        <ReceiptTicket
          bill={bill}
          venueName={venueName}
          tableName={tableName}
          currency={currency}
        />
      </div>
    </div>
  );
}
