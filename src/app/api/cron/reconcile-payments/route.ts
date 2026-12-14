import { NextResponse, type NextRequest } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { runPaymentReconciliation } from "@/lib/billing/payment-reconciliation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json(
      { ok: false, error: "unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const result = await runPaymentReconciliation();
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Payment reconciliation cron failed", error);
    return NextResponse.json(
      { ok: false, error: "payment_reconciliation_failed" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
