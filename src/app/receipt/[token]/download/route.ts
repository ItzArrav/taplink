import { unstable_noStore as noStore } from "next/cache";
import { NextResponse } from "next/server";
import { PAYMENT_LABELS } from "@/components/dine/receipt-ticket";
import { clientIpFromHeaders } from "@/lib/device";
import { getBillByPublicToken } from "@/lib/dine-service";
import { formatDateTime, formatMoney } from "@/lib/format";
import { checkRateLimit, hashRateLimitKey } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  noStore();
  const { token } = await params;
  const rate = await checkRateLimit(
    `receipt-download:${hashRateLimitKey(clientIpFromHeaders(request.headers))}`,
    { limit: 60, windowSeconds: 60, prefix: "receipt" },
  );
  if (!rate.success) {
    return new NextResponse("Too many requests", {
      status: 429,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": String(rate.retryAfterSeconds ?? 60),
      },
    });
  }

  const bill = await getBillByPublicToken(token);

  if (!bill) {
    return new NextResponse("Receipt not found", { status: 404 });
  }

  const paymentLabel =
    PAYMENT_LABELS[bill.payment_method] ?? bill.payment_method;
  const money = (value: number) =>
    escapeHtml(formatMoney(value, bill.currency));

  const itemRows = bill.items_snapshot
    .map((item) => {
      const notes = item.notes
        ? `<small>${escapeHtml(item.notes)}</small>`
        : "";

      return `<div class="item">
        <span class="qty">${item.quantity}×</span>
        <span class="name">${escapeHtml(item.name)}${notes}</span>
        <span class="amount">${money(item.price * item.quantity)}</span>
      </div>`;
    })
    .join("");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Receipt #${bill.bill_number} · ${escapeHtml(bill.venue_name)}</title>
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      background: #f6f0e4;
      color: #18241c;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12px;
      line-height: 1.5;
    }
    .print-button {
      display: block;
      margin: 0 auto 16px;
      border: 1px solid #18241c;
      border-radius: 999px;
      background: #18241c;
      color: #f8f4ea;
      padding: 10px 18px;
      font: inherit;
      font-weight: 700;
      cursor: pointer;
    }
    .receipt {
      width: 80mm;
      max-width: 100%;
      margin: 0 auto;
      background: #fff;
      border: 1px solid #e5ddc9;
      padding: 6mm 5mm;
    }
    .head { text-align: center; border-bottom: 1px dashed #000; padding-bottom: 3mm; }
    .brand { font-size: 15px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; }
    .title { margin-top: 1mm; font-size: 12px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
    .meta { margin-top: 1mm; font-size: 11px; }
    .row { display: flex; justify-content: space-between; gap: 3mm; margin-top: 2mm; }
    .divider { border-top: 1px dashed #000; margin: 3mm 0; }
    .item { display: flex; align-items: flex-start; gap: 2mm; margin-bottom: 1.5mm; }
    .qty { min-width: 7mm; }
    .name { flex: 1; overflow-wrap: anywhere; }
    .name small { display: block; font-style: italic; font-size: 10px; }
    .amount { text-align: right; white-space: nowrap; }
    .total { display: flex; justify-content: space-between; gap: 3mm; font-size: 15px; font-weight: 700; }
    .review { margin-top: 4mm; border: 1px dashed #000; padding: 2mm; text-align: center; font-size: 10px; }
    .review a { display: inline-block; margin-top: 1mm; color: #18241c; font-weight: 700; }
    .footer { margin-top: 4mm; border-top: 1px dashed #000; padding-top: 2mm; text-align: center; font-size: 10px; text-transform: uppercase; letter-spacing: .08em; }
    @media print {
      @page { size: 80mm auto; margin: 0; }
      body { background: #fff; padding: 0; }
      .print-button { display: none; }
      .receipt { width: 80mm; border: 0; padding: 3mm; }
    }
  </style>
</head>
<body>
  <button class="print-button" type="button" onclick="window.print()">Print / Save as PDF</button>
  <div class="receipt">
    <div class="head">
      <div class="brand">${escapeHtml(bill.venue_name)}</div>
      <div class="title">Final bill</div>
      <div class="meta">Bill #${bill.bill_number}</div>
    </div>

    <div class="row"><span>Table</span><span>${escapeHtml(bill.table_name)}</span></div>
    <div class="row"><span>Payment</span><span>${escapeHtml(paymentLabel)}</span></div>
    <div class="row"><span>Settled</span><span>${escapeHtml(formatDateTime(bill.settled_at))}</span></div>

    <div class="divider"></div>
    ${itemRows || '<div class="item"><span class="name">No items on this bill.</span></div>'}
    <div class="divider"></div>

    <div class="row"><span>Subtotal</span><span>${money(bill.subtotal)}</span></div>
    <div class="row"><span>Tax</span><span>${money(bill.tax_amount)}</span></div>
    <div class="row"><span>Discount</span><span>${money(bill.discount_amount)}</span></div>
    <div class="divider"></div>
    <div class="total"><span>Total</span><span>${money(bill.grand_total)}</span></div>

    <div class="review">
      <div>Enjoyed your meal?</div>
      <a href="${escapeHtml(bill.google_review_url)}" target="_blank" rel="noopener noreferrer">Leave a Google Review</a>
    </div>

    <div class="footer">Powered by TapLink</div>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `attachment; filename="taplink-receipt-${bill.bill_number}.html"`,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
