"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { buttonClass } from "@/components/ui/styles";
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

export function RenewForm({
  code,
  amount,
  configured,
}: {
  code: string;
  amount: number;
  configured: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [renewedUntil, setRenewedUntil] = useState<string | null>(null);

  async function startRenewal() {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/billing/renew-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        message?: string;
        keyId?: string;
        orderId?: string;
        amount?: number;
        currency?: string;
      };

      if (!response.ok || !data.orderId || !data.keyId) {
        throw new Error(
          data.message ?? "We couldn't start the renewal. Please try again.",
        );
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error(
          "Razorpay checkout could not load. Check your connection and try again.",
        );
      }

      const options: RazorpayCheckoutOptions = {
        key: data.keyId,
        order_id: data.orderId,
        amount: data.amount,
        currency: data.currency,
        name: "TapLink",
        description: `Card renewal — 1 year`,
        handler: async (result) => {
          try {
            const verify = await fetch("/api/billing/renew-card/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                code,
                razorpay_order_id: result.razorpay_order_id ?? "",
                razorpay_payment_id: result.razorpay_payment_id,
                razorpay_signature: result.razorpay_signature,
              }),
            });
            const confirmed = (await verify.json().catch(() => ({}))) as {
              message?: string;
              renewsAt?: string | null;
            };

            if (!verify.ok) {
              throw new Error(
                confirmed.message ??
                  "Payment received, but we couldn't confirm it. Contact support.",
              );
            }

            const until = confirmed.renewsAt
              ? new Intl.DateTimeFormat("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                }).format(new Date(confirmed.renewsAt))
              : "the new expiry";

            setRenewedUntil(until);
            setLoading(false);
            router.refresh();
          } catch (verifyError) {
            setError(
              verifyError instanceof Error
                ? verifyError.message
                : "We couldn't confirm the renewal.",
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
        setError(
          "The payment didn't go through. No charge was made — try another method.",
        );
      });
      checkout.open();
    } catch (renewError) {
      setError(
        renewError instanceof Error
          ? renewError.message
          : "We couldn't start the renewal.",
      );
      setLoading(false);
    }
  }

  if (renewedUntil) {
    return (
      <div className="rounded-2xl border border-forest/20 bg-forest/[0.06] px-4 py-3 text-sm leading-relaxed text-forest">
        Renewed. This card is active until{" "}
        <strong className="font-semibold">{renewedUntil}</strong>.
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={startRenewal}
        disabled={!configured || loading}
        className={buttonClass("primary", "lg", "w-full")}
      >
        {loading ? "Opening checkout…" : `Renew for ₹${amount}`}
      </button>
      {!configured && (
        <p className="mt-2 text-center text-[0.68rem] text-ink/40">
          Razorpay is not configured on this deployment.
        </p>
      )}
      {error && (
        <p className="mt-3 rounded-2xl border border-coral/20 bg-coral/[0.06] px-4 py-3 text-center text-xs leading-relaxed text-coral-deep">
          {error}
        </p>
      )}
    </div>
  );
}
