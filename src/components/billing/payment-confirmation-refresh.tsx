"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Razorpay's checkout handler fires before the webhook is guaranteed to be
 * processed. Refresh a few times after the welcome redirect so the active plan
 * and auto-provisioned link appear without the visitor reloading manually.
 */
export function PaymentConfirmationRefresh({ active }: { active: boolean }) {
  const router = useRouter();

  useEffect(() => {
    if (!active) return;

    let count = 0;
    const interval = window.setInterval(() => {
      count += 1;
      router.refresh();
      if (count >= 6) window.clearInterval(interval);
    }, 4_000);

    return () => window.clearInterval(interval);
  }, [active, router]);

  return null;
}
