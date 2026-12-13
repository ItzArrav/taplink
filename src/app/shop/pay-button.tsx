"use client";

import { useState } from "react";
import { buttonClass } from "@/components/ui/styles";
import { formatInr } from "@/lib/billing/plans";
import type {
  RazorpayCheckoutOptions,
  RazorpayInstance,
} from "@/types/razorpay";

let scriptPromise: Promise<boolean> | null = null;

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

  return scriptPromise;
}

export function HardwarePayButton({
  orderNo,
  total,
  configured,
}: {
  orderNo: number;
  total: number;
  configured: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const [paid, setPaid] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/billing/hardware/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNo }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        message?: string;
        paid?: boolean;
        keyId?: string;
        orderId?: string;
        amount?: number;
        currency?: string;
      };

      if (data.paid) {
        setPaid(true);
        setLoading(false);
        return;
      }
      if (!response.ok || !data.orderId || !data.keyId) {
        throw new Error(data.message ?? "We couldn't start the payment.");
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error("Razorpay checkout could not load.");
      }

      const options: RazorpayCheckoutOptions = {
        key: data.keyId,
        order_id: data.orderId,
        amount: data.amount,
        currency: data.currency,
        name: "TapLink",
        description: `Hardware order #${orderNo}`,
        method: { upi: false },
        handler: async (result) => {
          try {
            const verify = await fetch("/api/billing/hardware/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderNo,
                razorpay_order_id: result.razorpay_order_id ?? "",
                razorpay_payment_id: result.razorpay_payment_id,
                razorpay_signature: result.razorpay_signature,
              }),
            });
            const confirmed = (await verify.json().catch(() => ({}))) as {
              message?: string;
            };
            if (!verify.ok) {
              throw new Error(
                confirmed.message ??
                  "Payment received, but we couldn't confirm it. Contact support.",
              );
            }
            setPaid(true);
            setLoading(false);
          } catch (verifyError) {
            setError(
              verifyError instanceof Error
                ? verifyError.message
                : "We couldn't confirm the payment.",
            );
            setLoading(false);
          }
        },
        theme: { color: "#1f5d43" },
        modal: {
          confirm_close: true,
          ondismiss: () => setLoading(false),
        },
      };

      const checkout = new window.Razorpay(options) as RazorpayInstance;
      checkout.on?.("payment.failed", () => {
        setLoading(false);
        setError("The payment didn't go through. No charge was made.");
      });
      checkout.open();
    } catch (payError) {
      setError(
        payError instanceof Error ? payError.message : "Payment failed.",
      );
      setLoading(false);
    }
  }

  if (paid) {
    return (
      <div className="rounded-2xl border border-forest/20 bg-forest/[0.06] px-4 py-3 text-sm leading-relaxed text-forest">
        Payment received. We&apos;ll confirm stock and dispatch next.
      </div>
    );
  }

  if (!configured) {
    return (
      <p className="text-xs leading-relaxed text-ink/45">
        Online payment is not enabled yet. We&apos;ll confirm stock and payment
        over email before dispatch.
      </p>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={pay}
        disabled={loading}
        className={buttonClass("primary", "md", "w-full")}
      >
        {loading
          ? "Opening checkout…"
          : `Pay ${formatInr(total)} now (card/netbanking)`}
      </button>
      {error && (
        <p className="mt-2 text-center text-xs leading-relaxed text-coral-deep">
          {error}
        </p>
      )}
    </div>
  );
}
