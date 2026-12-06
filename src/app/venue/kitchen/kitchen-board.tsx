"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckIcon } from "@/components/icons";
import { buttonClass } from "@/components/ui/styles";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/cn";
import { useLivePoll } from "@/hooks/use-live-poll";
import type { OrderStatus, StaffOrder } from "@/types/database";
import { updateOrderStatus } from "../actions";

const LANES: Array<{
  status: Extract<OrderStatus, "received" | "preparing" | "ready">;
  label: string;
  hint: string;
  accent: string;
}> = [
  {
    status: "received",
    label: "New tickets",
    hint: "Start as soon as you can",
    accent: "border-coral/25 bg-coral/[0.045]",
  },
  {
    status: "preparing",
    label: "On the line",
    hint: "Cooking now",
    accent: "border-forest/20 bg-forest/[0.04]",
  },
  {
    status: "ready",
    label: "Ready to serve",
    hint: "Waiting for pickup",
    accent: "border-[#d8bf63]/40 bg-[#fff8e1]",
  },
];

const NEXT_STATUS: Record<
  "received" | "preparing" | "ready",
  { status: OrderStatus; label: string; variant: "lime" | "primary" | "secondary" }
> = {
  received: { status: "preparing", label: "Start preparing", variant: "lime" },
  preparing: { status: "ready", label: "Mark ready", variant: "primary" },
  ready: { status: "served", label: "Mark served", variant: "secondary" },
};

function sourceLabel(source: StaffOrder["source"]) {
  if (source === "dine_in") return null;
  return source
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function elapsedLabel(createdAt: string, now: number) {
  const seconds = Math.max(
    0,
    Math.floor((now - new Date(createdAt).getTime()) / 1000),
  );
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  if (minutes < 60) return `${minutes}m ${String(remainder).padStart(2, "0")}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${String(minutes % 60).padStart(2, "0")}m`;
}

function elapsedTone(createdAt: string, now: number) {
  const minutes = (now - new Date(createdAt).getTime()) / 60000;
  if (minutes >= 15) return "bg-coral text-white";
  if (minutes >= 8) return "bg-[#fff1cf] text-[#8a6100]";
  return "bg-ink/[0.06] text-ink/50";
}

export function KitchenBoard({
  venueName,
  currency,
  initialOrders,
}: {
  venueName: string;
  currency: string;
  initialOrders: StaffOrder[];
}) {
  const [orders, setOrders] = useState(initialOrders);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const audioContextRef = useRef<AudioContext | null>(null);
  const seenReceivedRef = useRef(
    new Set(
      initialOrders
        .filter((order) => order.status === "received")
        .map((order) => order.id),
    ),
  );

  useEffect(() => {
    setOrders(initialOrders);
  }, [initialOrders]);

  useLivePoll(() => setNow(Date.now()), { intervalMs: 1000 });

  useLivePoll(
    async () => {
      const response = await fetch("/api/venue/live?scope=kitchen", {
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = (await response.json()) as { orders?: StaffOrder[] };
      if (Array.isArray(data.orders)) setOrders(data.orders);
    },
    { intervalMs: 5000, enabled: !busyId },
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const getAudioContext = useCallback(() => {
    if (typeof window === "undefined") return null;
    if (!audioContextRef.current) {
      const AudioContextCtor = window.AudioContext;
      if (!AudioContextCtor) return null;
      audioContextRef.current = new AudioContextCtor();
    }
    const context = audioContextRef.current;
    if (context.state === "suspended") {
      void context.resume();
    }
    return context;
  }, []);

  const playChime = useCallback(() => {
    const context = getAudioContext();
    if (!context) return;
    const start = context.currentTime;
    const tone = (frequency: number, offset: number, duration: number) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "square";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start + offset);
      gain.gain.exponentialRampToValueAtTime(0.055, start + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        start + offset + duration,
      );
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start + offset);
      oscillator.stop(start + offset + duration + 0.02);
    };
    tone(880, 0, 0.16);
    tone(660, 0.18, 0.16);
    tone(880, 0.36, 0.2);
  }, [getAudioContext]);

  useEffect(() => {
    const received = orders.filter((order) => order.status === "received");
    const fresh = received.filter(
      (order) => !seenReceivedRef.current.has(order.id),
    );
    for (const order of received) {
      seenReceivedRef.current.add(order.id);
    }
    if (soundEnabled && fresh.length > 0) {
      playChime();
    }
  }, [orders, soundEnabled, playChime]);

  useEffect(() => {
    return () => {
      const context = audioContextRef.current;
      if (context) {
        void context.close();
        audioContextRef.current = null;
      }
    };
  }, []);

  const counts = useMemo(
    () => ({
      received: orders.filter((order) => order.status === "received").length,
      preparing: orders.filter((order) => order.status === "preparing").length,
      ready: orders.filter((order) => order.status === "ready").length,
    }),
    [orders],
  );

  function toggleSound() {
    if (!soundEnabled) {
      getAudioContext();
      playChime();
    }
    setSoundEnabled((value) => !value);
  }

  async function advance(order: StaffOrder) {
    if (busyId) return;
    const next = NEXT_STATUS[order.status as keyof typeof NEXT_STATUS];
    if (!next) return;

    setBusyId(order.id);
    const result = await updateOrderStatus(order.id, next.status);
    setBusyId(null);

    if (!result.ok) {
      setToast(result.error);
      return;
    }

    setOrders((previous) =>
      next.status === "served"
        ? previous.filter((entry) => entry.id !== order.id)
        : previous.map((entry) =>
            entry.id === order.id ? { ...entry, status: next.status } : entry,
          ),
    );
  }

  async function decline(order: StaffOrder) {
    if (busyId) return;
    setBusyId(order.id);
    const result = await updateOrderStatus(order.id, "cancelled");
    setBusyId(null);
    if (!result.ok) {
      setToast(result.error);
      return;
    }
    setOrders((previous) => previous.filter((entry) => entry.id !== order.id));
  }

  return (
    <main className="container-page animate-rise py-7 sm:py-9">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Link
            href="/venue"
            className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-coral transition hover:text-coral-deep"
          >
            ← Back to orders
          </Link>
          <h1 className="mt-2 font-display text-4xl leading-none text-ink sm:text-5xl">
            Kitchen
          </h1>
          <p className="mt-2 text-sm text-ink/45">
            {venueName} · live tickets
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-ink/10 bg-white/60 px-3 py-1.5 text-[0.62rem] font-bold uppercase tracking-[0.12em] text-ink/45">
            {orders.length} active
          </span>
          <button
            type="button"
            onClick={toggleSound}
            className={buttonClass(
              "secondary",
              "sm",
              soundEnabled ? "border-forest/30 text-forest" : "",
            )}
            aria-pressed={soundEnabled}
          >
            {soundEnabled ? "Buzzer on" : "Buzzer off"}
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {LANES.map((lane) => {
          const laneOrders = orders.filter(
            (order) => order.status === lane.status,
          );
          return (
            <section
              key={lane.status}
              className={cn(
                "rounded-[1.6rem] border p-3.5",
                lane.accent,
              )}
            >
              <div className="flex items-end justify-between gap-3 px-1">
                <div>
                  <p className="text-[0.6rem] font-bold uppercase tracking-[0.16em] text-ink/40">
                    {lane.label}
                  </p>
                  <p className="mt-0.5 text-[0.65rem] text-ink/35">
                    {lane.hint}
                  </p>
                </div>
                <span className="rounded-full bg-white/70 px-2.5 py-1 text-xs font-bold text-ink/50">
                  {counts[lane.status]}
                </span>
              </div>

              <div className="mt-3 space-y-3">
                {laneOrders.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-ink/15 bg-white/35 px-4 py-10 text-center text-xs text-ink/35">
                    No tickets here.
                  </div>
                )}

                {laneOrders.map((order) => {
                  const next =
                    NEXT_STATUS[order.status as keyof typeof NEXT_STATUS];
                  const source = sourceLabel(order.source);
                  const orderBusy = busyId === order.id;

                  return (
                    <article
                      key={order.id}
                      className="rounded-2xl border border-ink/10 bg-paper p-4 shadow-[0_14px_34px_-30px_rgba(24,36,28,0.5)]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-forest-deep px-2.5 py-1 text-[0.6rem] font-bold uppercase tracking-[0.1em] text-cream">
                              {order.table_name ?? "Table"}
                            </span>
                            <span className="text-[0.6rem] font-bold uppercase tracking-[0.1em] text-ink/35">
                              KOT #{order.order_no}
                            </span>
                            {source && (
                              <span className="rounded-full border border-ink/10 bg-white/70 px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.08em] text-ink/45">
                                {source}
                              </span>
                            )}
                          </div>
                          {order.customer_name && order.source !== "dine_in" && (
                            <p className="mt-1.5 truncate text-[0.65rem] text-ink/40">
                              {order.customer_name}
                              {order.customer_phone
                                ? ` · ${order.customer_phone}`
                                : ""}
                            </p>
                          )}
                        </div>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2.5 py-1 text-[0.6rem] font-bold tabular-nums",
                            elapsedTone(order.created_at, now),
                          )}
                          title="Time since the order was placed"
                        >
                          {elapsedLabel(order.created_at, now)}
                        </span>
                      </div>

                      <div className="mt-3 space-y-1.5 border-y border-ink/[0.07] py-3">
                        {order.order_items.map((item) => (
                          <div key={item.id}>
                            <p className="text-sm font-semibold text-ink">
                              <span className="mr-1.5 text-ink/40">
                                {item.quantity}×
                              </span>
                              {item.name}
                            </p>
                            {item.notes && (
                              <p className="mt-0.5 pl-5 text-[0.65rem] font-semibold italic text-coral-deep/75">
                                {item.notes}
                              </p>
                            )}
                          </div>
                        ))}
                        {order.notes && (
                          <p className="mt-1 rounded-xl bg-ink/[0.04] px-2.5 py-1.5 text-[0.65rem] leading-relaxed text-ink/50">
                            Note: {order.notes}
                          </p>
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="text-[0.65rem] font-semibold text-ink/40">
                          {formatMoney(order.total, currency)}
                        </span>
                        <div className="flex items-center gap-2">
                          {order.status === "received" && (
                            <button
                              type="button"
                              disabled={orderBusy}
                              onClick={() => void decline(order)}
                              className={buttonClass("danger", "sm")}
                            >
                              Decline
                            </button>
                          )}
                          {next && (
                            <button
                              type="button"
                              disabled={orderBusy}
                              onClick={() => void advance(order)}
                              className={buttonClass(next.variant, "sm")}
                            >
                              {orderBusy ? "Updating…" : next.label}
                              {!orderBusy && (
                                <CheckIcon className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {toast && (
        <div
          className="fixed left-1/2 top-4 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-coral/30 bg-coral px-4 py-3 text-sm font-semibold text-white shadow-lg"
          role="status"
        >
          {toast}
        </div>
      )}
    </main>
  );
}
