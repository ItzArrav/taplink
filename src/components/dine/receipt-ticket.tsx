import type { BillPaymentMethod, SessionBill } from "@/types/database";
import { formatMoney } from "@/lib/format";

export const PAYMENT_LABELS: Record<BillPaymentMethod, string> = {
  cash: "Cash",
  upi: "UPI",
  card: "Card",
};

export function ReceiptTicket({
  bill,
  venueName,
  tableName,
  currency,
}: {
  bill: SessionBill;
  venueName: string;
  tableName: string;
  currency: string;
}) {
  return (
    <div className="receipt-ticket">
      <div className="receipt-head">
        <div className="receipt-brand">{venueName}</div>
        <div className="receipt-title">FINAL BILL</div>
        <div className="receipt-meta">Bill #{bill.bill_number}</div>
      </div>

      <div className="receipt-row">
        <span>Table</span>
        <span>{tableName}</span>
      </div>

      <div className="receipt-row">
        <span>Payment</span>
        <span>{PAYMENT_LABELS[bill.payment_method]}</span>
      </div>

      <div className="receipt-divider" />

      <div className="receipt-items">
        {bill.items_snapshot.map((item, index) => (
          <div className="receipt-item" key={`${item.order_no}-${index}`}>
            <span className="receipt-qty">{item.quantity}×</span>
            <span className="receipt-name">{item.name}</span>
            <span className="receipt-price">
              {formatMoney(item.price * item.quantity, currency)}
            </span>
          </div>
        ))}
      </div>

      <div className="receipt-divider" />

      <div className="receipt-total-row">
        <span>Subtotal</span>
        <span>{formatMoney(bill.subtotal, currency)}</span>
      </div>
      <div className="receipt-total-row">
        <span>Tax</span>
        <span>{formatMoney(bill.tax_amount, currency)}</span>
      </div>
      <div className="receipt-total-row">
        <span>Discount</span>
        <span>{formatMoney(bill.discount_amount, currency)}</span>
      </div>

      <div className="receipt-divider" />

      <div className="receipt-grand">
        <span>Total</span>
        <span>{formatMoney(bill.grand_total, currency)}</span>
      </div>

      <div className="receipt-footer">Powered by TapLink</div>
    </div>
  );
}
