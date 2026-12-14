"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLivePoll } from "@/hooks/use-live-poll";
import { cn } from "@/lib/cn";
import type { OrderStatus } from "@/types/database";

export type OrderTrackData = {
  orderNo: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  acceptedAt: string | null;
  readyAt: string | null;
  servedAt: string | null;
  total: number;
  currency: string;
  table: string;
  venue: { name: string; slug: string };
  items: Array<{ name: string; quantity: number; price: number }>;
  events: Array<{ status: OrderStatus; at: string }>;
};

const STEPS: Array<{ key: OrderStatus; label: string }> = [
  { key: "received", label: "Received" },
  { key: "preparing", label: "Preparing" },
  { key: "ready", label: "Ready" },
  { key: "served", label: "Served" },
];

function formatTime(value: string | null): string {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function money(value: number, currency: string): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let index = 0; index < rawData.length; index += 1) {
    outputArray[index] = rawData.charCodeAt(index);
  }
  return outputArray;
}

export function OrderTracker({
  token,
  initial,
  tableCode,
}: {
  token: string;
  initial: OrderTrackData;
  tableCode: string | null;
}) {
  const [data, setData] = useState(initial);
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushKey, setPushKey] = useState<string | null>(null);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [readyBanner, setReadyBanner] = useState(false);
  const statusRef = useRef(initial.status);
  const alertsRef = useRef(false);
  const pushSubscribedRef = useRef(false);

  useEffect(() => {
    alertsRef.current = alertsEnabled;
  }, [alertsEnabled]);

  useEffect(() => {
    pushSubscribedRef.current = pushSubscribed;
  }, [pushSubscribed]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/order/${token}/push`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then(async (config: { configured?: boolean; publicKey?: string } | null) => {
        if (cancelled || !config?.configured || !config.publicKey) return;
        setPushEnabled(true);
        setPushKey(config.publicKey);
        if (
          typeof Notification !== "undefined" &&
          Notification.permission === "granted" &&
          "serviceWorker" in navigator
        ) {
          try {
            const registration = await navigator.serviceWorker.getRegistration();
            const existing = await registration?.pushManager.getSubscription();
            if (existing) {
              setPushSubscribed(true);
              setAlertsEnabled(true);
            }
          } catch {
            // Push support is optional.
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("tl_order_alerts") === "1";
      if (
        stored &&
        (typeof Notification === "undefined" ||
          Notification.permission === "granted")
      ) {
        setAlertsEnabled(true);
      }
    } catch {
      // Ignore storage/permission failures.
    }
  }, []);

  useLivePoll(
    async () => {
      const response = await fetch(`/api/order/${token}`, {
        cache: "no-store",
      });
      if (!response.ok) return;
      const next = (await response.json()) as OrderTrackData;
      const previous = statusRef.current;
      statusRef.current = next.status;
      setData(next);

      if (next.status === "ready" && previous !== "ready") {
        setReadyBanner(true);
        navigator.vibrate?.([200, 100, 200]);

        if (
          alertsRef.current &&
          !pushSubscribedRef.current &&
          typeof Notification !== "undefined" &&
          Notification.permission === "granted"
        ) {
          try {
            const notification = new Notification(
              `Order #${next.orderNo} is ready`,
              {
                body: `${next.venue.name} · ${next.table}`,
                icon: "/icon.svg",
                tag: `order-${next.orderNo}`,
              },
            );
            notification.onclick = () => window.focus();
          } catch {
            // Some browsers require a service worker; the banner still shows.
          }
        }
      }
    },
    {
      intervalMs: 4000,
      enabled: data.status !== "completed" && data.status !== "cancelled",
    },
  );

  useEffect(() => {
    if (!readyBanner) return;
    const timer = window.setTimeout(() => setReadyBanner(false), 20000);
    return () => window.clearTimeout(timer);
  }, [readyBanner]);

  async function disableAlerts() {
    try {
      if (
        "serviceWorker" in navigator &&
        "PushManager" in window
      ) {
        const registration = await navigator.serviceWorker.getRegistration();
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription) {
          await fetch(`/api/order/${token}/push`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: subscription.endpoint }),
          }).catch(() => {});
          await subscription.unsubscribe().catch(() => {});
        }
      }
    } catch {
      // Fall through to clearing local state.
    }
    setPushSubscribed(false);
    setAlertsEnabled(false);
    try {
      localStorage.removeItem("tl_order_alerts");
    } catch {
      // Ignore storage failures.
    }
  }

  async function enableAlerts() {
    if (
      pushEnabled &&
      pushKey &&
      typeof Notification !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window
    ) {
      try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") return;

        await navigator.serviceWorker.register("/sw.js");
        const registration = await navigator.serviceWorker.ready;
        let subscription = await registration.pushManager.getSubscription();
        if (!subscription) {
          subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(pushKey),
          });
        }
        const json = subscription.toJSON();
        const response = await fetch(`/api/order/${token}/push`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subscription: {
              endpoint: subscription.endpoint,
              keys: {
                p256dh: json.keys?.p256dh ?? "",
                auth: json.keys?.auth ?? "",
              },
            },
          }),
        });
        if (!response.ok) throw new Error("push subscription failed");

        setPushSubscribed(true);
        setAlertsEnabled(true);
        try {
          localStorage.setItem("tl_order_alerts", "1");
        } catch {
          // Ignore storage failures.
        }
        return;
      } catch (error) {
        console.warn("Push setup failed, using foreground alerts", error);
      }
    }

    if (typeof Notification === "undefined") {
      setAlertsEnabled(true);
      try {
        localStorage.setItem("tl_order_alerts", "1");
      } catch {
        // Ignore.
      }
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        setAlertsEnabled(true);
        localStorage.setItem("tl_order_alerts", "1");
      }
    } catch {
      // Ignore permission failures; the banner still works.
    }
  }

  const cancelled = data.status === "cancelled";
  const currentIndex = cancelled
    ? -1
    : data.status === "completed"
      ? STEPS.length - 1
      : Math.max(
          0,
          STEPS.findIndex((step) => step.key === data.status),
        );

  const stepTimes: Record<string, string | null> = {
    received:
      data.events.find((event) => event.status === "received")?.at ??
      data.createdAt,
    preparing:
      data.events.find((event) => event.status === "preparing")?.at ??
      data.acceptedAt,
    ready:
      data.events.find((event) => event.status === "ready")?.at ?? data.readyAt,
    served:
      data.events.find((event) => event.status === "served")?.at ??
      data.servedAt,
  };

  const statusCopy: Record<
    OrderStatus,
    { title: string; detail: string }
  > = {
    received: {
      title: "Order received",
      detail: `Sent to the kitchen at ${formatTime(stepTimes.received)}.`,
    },
    preparing: {
      title: "Preparing your order",
      detail: `Started at ${formatTime(stepTimes.preparing)}.`,
    },
    ready: {
      title: "Ready to serve",
      detail: `A waiter is bringing order #${data.orderNo} to your table.`,
    },
    served: {
      title: "Served",
      detail: "Enjoy your meal.",
    },
    completed: {
      title: "Completed",
      detail: "This order is closed.",
    },
    cancelled: {
      title: "Order cancelled",
      detail: "Please speak to staff if you were charged.",
    },
  };
  const copy = statusCopy[data.status];

  return (
    <div className="mx-auto w-full max-w-md px-5">
      {readyBanner && (
        <div
          role="status"
          aria-live="assertive"
          className="sticky top-0 z-20 -mx-5 border-b border-forest/20 bg-forest px-5 py-3 text-cream"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold">Your food is ready</p>
              <p className="mt-0.5 text-[13px] leading-snug text-cream/70">
                A waiter is bringing order #{data.orderNo} to {data.table}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReadyBanner(false)}
              aria-label="Dismiss ready alert"
              className="-mr-1 -mt-1 grid h-8 w-8 shrink-0 place-items-center text-lg leading-none text-cream/60 transition hover:text-cream"
            >
              ×
            </button>
          </div>
        </div>
      )}

      <header className="flex h-12 items-center justify-between border-b border-ink/10">
        {tableCode ? (
          <Link
            href={`/t/${tableCode}`}
            prefetch={false}
            className="-mx-1 inline-flex min-h-10 items-center px-1 text-[13px] font-medium text-ink/55 transition hover:text-ink"
          >
            ← Menu
          </Link>
        ) : (
          <span />
        )}
        <span className="font-mono text-[11px] text-ink/40">
          Order #{data.orderNo}
        </span>
      </header>

      <section className="pt-7">
        <p className="text-[13px] text-ink/50">
          {data.venue.name} · {data.table}
        </p>
        <h1 className="mt-1.5 font-sans text-[27px] font-semibold leading-tight tracking-[-0.02em] text-ink">
          {copy.title}
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-ink/55">{copy.detail}</p>
      </section>

      {!cancelled && (
        <ol className="mt-8 grid grid-cols-4 gap-1.5">
          {STEPS.map((step, index) => {
            const done = index < currentIndex;
            const current = index === currentIndex;
            return (
              <li key={step.key}>
                <div
                  className={cn(
                    "h-[3px] rounded-full",
                    current
                      ? "bg-forest"
                      : done
                        ? "bg-forest/35"
                        : "bg-ink/10",
                  )}
                />
                <p
                  className={cn(
                    "mt-2 text-[11px] font-medium leading-tight",
                    current
                      ? "text-ink"
                      : done
                        ? "text-ink/60"
                        : "text-ink/35",
                  )}
                >
                  {step.label}
                </p>
                <p className="mt-0.5 font-mono text-[10px] leading-tight text-ink/35">
                  {stepTimes[step.key]
                    ? formatTime(stepTimes[step.key])
                    : "—"}
                </p>
              </li>
            );
          })}
        </ol>
      )}

      {cancelled && (
        <p className="mt-6 border-l-2 border-coral/50 pl-3 text-[13px] leading-relaxed text-ink/60">
          This order was cancelled by the restaurant before it was served.
        </p>
      )}

      <p className="mt-4 text-[11px] text-ink/45">
        Updated {formatTime(data.updatedAt)} · refreshes automatically
      </p>

      <section className="mt-9">
        <h2 className="font-sans text-xs font-medium text-ink/40">Order</h2>
        <ul className="mt-2">
          {data.items.map((item, index) => (
            <li
              key={`${item.name}-${index}`}
              className="flex justify-between gap-4 border-b border-ink/[0.07] py-2.5 text-sm text-ink/75 last:border-0"
            >
              <span className="min-w-0">
                {item.quantity} × {item.name}
              </span>
              <span className="shrink-0 font-mono text-[13px] tabular-nums text-ink/55">
                {money(item.price * item.quantity, data.currency)}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-1 flex justify-between gap-4 border-t border-ink/10 pt-3 text-sm font-semibold text-ink">
          <span>Total</span>
          <span className="font-mono text-[13px] tabular-nums">
            {money(data.total, data.currency)}
          </span>
        </div>
      </section>

      <div className="mt-8">
        {alertsEnabled ? (
          <div className="flex items-center justify-between border border-ink/10 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-ink">Ready alerts on</p>
              <p className="mt-0.5 text-xs text-ink/45">
                {pushSubscribed
                  ? "Push alerts will reach this browser even when this page is closed."
                  : "This browser will notify you while the page is open."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void disableAlerts()}
              className="shrink-0 text-[13px] font-medium text-ink/45 transition hover:text-ink"
            >
              Turn off
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={enableAlerts}
            className="flex w-full items-center justify-between gap-4 border border-ink/15 px-4 py-3 text-left transition hover:border-ink/25"
          >
            <span>
              <span className="block text-sm font-medium text-ink">
                Notify me when it&rsquo;s ready
              </span>
              <span className="mt-0.5 block text-xs text-ink/45">
                {pushEnabled
                  ? "Works even when this page is closed."
                  : "Works while this page is open."}
              </span>
            </span>
            <span className="shrink-0 text-[13px] text-forest">Turn on</span>
          </button>
        )}
      </div>

      <p className="mt-10 text-[11px] text-ink/35">TapLink</p>
    </div>
  );
}
