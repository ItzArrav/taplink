"use client";

import { useEffect, useRef, useState } from "react";
import { useLivePoll } from "@/hooks/use-live-poll";
import { buttonClass } from "@/components/ui/styles";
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
  { key: "received", label: "Order received" },
  { key: "preparing", label: "Preparing" },
  { key: "ready", label: "Ready to serve" },
  { key: "served", label: "Served" },
];

function formatTime(value: string | null): string {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function money(value: number, currency: string): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

export function OrderTracker({
  token,
  initial,
}: {
  token: string;
  initial: OrderTrackData;
}) {
  const [data, setData] = useState(initial);
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [readyBanner, setReadyBanner] = useState(false);
  const statusRef = useRef(initial.status);
  const alertsRef = useRef(false);

  useEffect(() => {
    alertsRef.current = alertsEnabled;
  }, [alertsEnabled]);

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
    { intervalMs: 4000 },
  );

  useEffect(() => {
    if (!readyBanner) return;
    const timer = window.setTimeout(() => setReadyBanner(false), 20000);
    return () => window.clearTimeout(timer);
  }, [readyBanner]);

  async function enableAlerts() {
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

  const currentIndex = STEPS.findIndex((step) => step.key === data.status);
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
  const cancelled = data.status === "cancelled";

  return (
    <div className="relative">
      {readyBanner && (
        <div
          role="status"
          aria-live="assertive"
          className="sticky top-3 z-20 mb-4 flex items-start gap-3 rounded-2xl border border-forest/25 bg-lime px-4 py-3 text-forest-deep shadow-lift"
        >
          <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-forest-deep text-lime">
            ✓
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">Your food is ready.</p>
            <p className="mt-0.5 text-xs leading-relaxed text-forest-deep/70">
              Order #{data.orderNo} · {data.venue.name} · {data.table}.
              Your waiter is bringing it over.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setReadyBanner(false)}
            aria-label="Dismiss ready alert"
            className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-forest-deep/50 hover:bg-forest-deep/10 hover:text-forest-deep"
          >
            ×
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-[2rem] border border-ink/10 bg-paper shadow-lift">
        <div className="relative overflow-hidden bg-forest-deep px-5 pb-8 pt-6 text-cream sm:px-6">
          <div className="pointer-events-none absolute inset-0 bg-dot-grid-light opacity-20" />
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-lime/15 blur-3xl" />
          <div className="relative flex items-start justify-between gap-4">
            <div>
              <p className="text-[0.6rem] font-bold uppercase tracking-[0.18em] text-lime/70">
                Order tracking
              </p>
              <h1 className="mt-1 font-display text-3xl leading-tight">
                {data.venue.name}
              </h1>
              <p className="mt-1 text-xs text-cream/55">
                Order #{data.orderNo} · {data.table}
              </p>
            </div>
            <span className="rounded-full border border-cream/15 px-2.5 py-1 text-[0.58rem] font-bold uppercase tracking-[0.1em] text-cream/60">
              {cancelled ? "Cancelled" : STEPS[currentIndex]?.label ?? data.status}
            </span>
          </div>
        </div>

        <div className="px-5 py-5 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-[0.65rem] font-bold uppercase tracking-[0.12em] text-ink/40">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-forest opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-forest" />
              </span>
              Live
            </span>
            <span className="text-[0.65rem] font-semibold text-ink/40">
              Updated {formatTime(data.updatedAt)}
            </span>
          </div>

          <ol className="mt-5 space-y-0">
            {STEPS.map((step, index) => {
              const done = currentIndex >= index && !cancelled;
              const current = currentIndex === index && !cancelled;
              return (
                <li key={step.key} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={cn(
                        "grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[0.65rem] font-bold",
                        done
                          ? "border-forest bg-forest text-cream"
                          : "border-ink/15 bg-white text-ink/30",
                        current && "ring-4 ring-forest/15",
                      )}
                    >
                      {done ? "✓" : index + 1}
                    </span>
                    {index < STEPS.length - 1 && (
                      <span
                        className={cn(
                          "my-1 h-8 w-px",
                          currentIndex > index ? "bg-forest" : "bg-ink/10",
                        )}
                      />
                    )}
                  </div>
                  <div className="pb-4">
                    <p
                      className={cn(
                        "text-sm font-semibold",
                        done ? "text-ink" : "text-ink/40",
                      )}
                    >
                      {step.label}
                    </p>
                    <p className="mt-0.5 text-[0.68rem] text-ink/35">
                      {stepTimes[step.key]
                        ? formatTime(stepTimes[step.key])
                        : done
                          ? "Done"
                          : "Waiting"}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>

          {cancelled && (
            <p className="mt-2 rounded-2xl border border-coral/20 bg-coral/[0.06] px-4 py-3 text-xs leading-relaxed text-coral-deep">
              This order was cancelled by the restaurant. Please speak to the
              staff if you were charged.
            </p>
          )}

          <div className="mt-4 rounded-2xl border border-ink/10 bg-cream/40 p-4">
            <ul className="space-y-1.5">
              {data.items.map((item, index) => (
                <li
                  key={`${item.name}-${index}`}
                  className="flex justify-between gap-3 text-sm text-ink/70"
                >
                  <span>
                    {item.quantity}× {item.name}
                  </span>
                  <span className="tabular-nums text-ink/50">
                    {money(item.price * item.quantity, data.currency)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex justify-between border-t border-ink/10 pt-2 text-sm font-bold text-ink">
              <span>Total</span>
              <span className="tabular-nums">
                {money(data.total, data.currency)}
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[0.68rem] leading-relaxed text-ink/40">
              Keep this page open for live updates, or save the link to reopen.
            </p>
            {alertsEnabled ? (
              <span className="inline-flex items-center gap-1.5 text-[0.68rem] font-semibold text-forest">
                ✓ Alerts on
              </span>
            ) : (
              <button
                type="button"
                onClick={enableAlerts}
                className={buttonClass("secondary", "sm")}
              >
                Enable ready alerts
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="mt-4 text-center text-[0.65rem] font-semibold text-ink/35">
        TapLink · one permanent tap
      </p>
    </div>
  );
}
