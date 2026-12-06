"use client";

import { useMemo, useState } from "react";
import { BillPaymentMethod, StaffOrder } from "@/types/database";
import { buttonClass, inputClass, labelClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";

const PAYMENT_METHODS: Array<{
  value: BillPaymentMethod;
  label: string;
}> = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
];

export function SettleBillModal({
  orders,
  tableName,
  currency,
  onSettle,
  onClose,
}: {
  orders: StaffOrder[];
  tableName: string;
  currency: string;
  onSettle: (input: {
    taxAmount: number;
    discountAmount: number;
    paymentMethod: BillPaymentMethod;
  }) => void | Promise<void>;
  onClose: () => void;
}) {
  const [taxAmount, setTaxAmount] = useState("0");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [paymentMethod, setPaymentMethod] =
    useState<BillPaymentMethod>("cash");

  const subtotal = useMemo(
    () =>
      orders
        .filter((order) => order.status !== "cancelled")
        .reduce((sum, order) => sum + order.total, 0),
    [orders],
  );

  const taxValue = Number.isFinite(Number(taxAmount))
    ? Math.max(0, Number(taxAmount))
    : 0;
  const discountValue = Number.isFinite(Number(discountAmount))
    ? Math.max(0, Number(discountAmount))
    : 0;
  const grandTotal = Math.max(subtotal + taxValue - discountValue, 0);

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-ink/55 p-4 backdrop-blur-sm">
      <div className="relative flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-y-auto overscroll-contain rounded-[2rem] border border-ink/10 bg-cream p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.16em] text-coral">
              Settle bill
            </p>
            <h2 className="mt-1 font-display text-3xl text-ink">
              {tableName}
            </h2>
            <p className="mt-1 text-sm text-ink/45">
              Review the table, add tax or a discount, then close the bill.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-ink/10 bg-paper text-xl text-ink/50 transition hover:text-ink"
            aria-label="Close settle bill"
          >
            ×
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {orders
            .filter((order) => order.status !== "cancelled")
            .map((order) => (
              <div
                key={order.id}
                className="rounded-[1.4rem] border border-ink/10 bg-paper/90 p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-ink/35">
                      Order #{order.order_no}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-ink">
                      {order.customer_name ?? "Guest"}
                    </p>
                  </div>
                  <span className="font-display text-xl text-ink">
                    {formatMoney(order.total, currency)}
                  </span>
                </div>

                <div className="mt-3 space-y-1.5 border-t border-ink/[0.07] pt-3">
                  {order.order_items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-3"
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
            ))}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="bill-tax" className={labelClass}>
              Tax amount
            </label>
            <input
              id="bill-tax"
              type="number"
              min="0"
              step="0.01"
              value={taxAmount}
              onChange={(event) => setTaxAmount(event.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="bill-discount" className={labelClass}>
              Discount amount
            </label>
            <input
              id="bill-discount"
              type="number"
              min="0"
              step="0.01"
              value={discountAmount}
              onChange={(event) => setDiscountAmount(event.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div className="mt-5">
          <p className={labelClass}>Payment method</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {PAYMENT_METHODS.map((method) => (
              <button
                key={method.value}
                type="button"
                onClick={() => setPaymentMethod(method.value)}
                className={cn(
                  "h-11 rounded-2xl border text-xs font-bold transition",
                  paymentMethod === method.value
                    ? "border-forest bg-forest text-cream"
                    : "border-ink/10 bg-paper/70 text-ink/50 hover:border-forest/30",
                )}
              >
                {method.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 rounded-[1.5rem] bg-forest-deep p-4 text-cream">
          <div className="flex items-center justify-between text-sm">
            <span className="text-cream/55">Subtotal</span>
            <span>{formatMoney(subtotal, currency)}</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-sm">
            <span className="text-cream/55">Tax</span>
            <span>{formatMoney(taxValue, currency)}</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-sm">
            <span className="text-cream/55">Discount</span>
            <span>{formatMoney(discountValue, currency)}</span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-cream/10 pt-3">
            <span className="text-xs font-bold uppercase tracking-[0.12em] text-cream/45">
              Total due
            </span>
            <span className="font-display text-2xl">
              {formatMoney(grandTotal, currency)}
            </span>
          </div>

          <button
            type="button"
            onClick={() =>
              void onSettle({
                taxAmount: taxValue,
                discountAmount: discountValue,
                paymentMethod,
              })
            }
            className={buttonClass("lime", "lg", "mt-4 w-full")}
          >
            Close &amp; generate bill
          </button>
        </div>
      </div>
    </div>
  );
}
