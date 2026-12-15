"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckIcon } from "@/components/icons";
import { buttonClass } from "@/components/ui/styles";
import { TableMark, tableMarkLabel } from "@/components/ui/table-mark";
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
    accent: "border-t-coral",
  },
  {
    status: "preparing",
    label: "On the line",
    hint: "Cooking now",
    accent: "border-t-brass",
  },
  {
    status: "ready",
    label: "Ready to serve",
    hint: "Waiting for pickup",
    accent: "border-t-forest",
  },
];

const NEXT_STATUS: Record<
  "received" | "preparing" | "ready",
  { status: OrderStatus; label: string; variant: "lime" | "primary" | "secondary" }
> = {
  received: { status: "preparing", label: "Start preparing", variant: "primary" },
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
  if (minutes >= 15) return "text-coral-deep";
  if (minutes >= 8) return "text-[#8a6100]";
  return "text-ink/50";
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
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);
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
    <main className="container-page py-7 sm:py-9">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Link
            href="/venue"
            className="inline-flex min-h-9 items-center text-xs font-medium text-ink/50 transition hover:text-ink"
          >
            ← Back to orders
          </Link>
          <h1 className="mt-2 text-3xl leading-tight text-ink sm:text-4xl">
            Kitchen
          </h1>
          <p className="mt-2 text-sm text-ink/50">
            {venueName} · live tickets
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-ink/10 bg-paper px-3 py-1.5 font-mono text-[0.7rem] text-ink/50">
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

      <div className="mt-7 grid gap-x-6 gap-y-8 lg:grid-cols-3">
        {LANES.map((lane) => {
          const laneOrders = orders.filter(
            (order) => order.status === lane.status,
          );
          return (
            <section
              key={lane.status}
              className={cn("border-t-2 pt-4", lane.accent)}
            >
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <p className="text-[0.95rem] font-medium text-ink">
                    {lane.label}
                  </p>
                  <p className="mt-0.5 text-xs text-ink/45">{lane.hint}</p>
                </div>
                <span className="font-mono text-sm tabular-nums text-ink/50">
                  {counts[lane.status]}
                </span>
              </div>

              <div className="mt-4 space-y-3">
                {laneOrders.length === 0 && (
                  <div className="rounded-lg border border-dashed border-ink/15 px-4 py-8 text-center text-xs text-ink/40">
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
                      className="ticket rounded-lg p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <TableMark
                            size="sm"
                            label={
                              order.source === "dine_in"
                                ? tableMarkLabel(order.table_name)
                                : tableMarkLabel(source ?? "Table")
                            }
                          />
                          <div className="min-w-0">
                            <p className="truncate text-[0.92rem] font-medium leading-tight text-ink">
                              {order.source === "dine_in"
                                ? (order.table_name ?? "Table")
                                : (source ?? "Platform")}
                            </p>
                            <p className="mt-1 truncate font-mono text-[0.68rem] text-ink/45">
                              KOT #{order.order_no}
                              {order.source !== "dine_in" && source
                                ? ` · ${source}`
                                : ""}
                            </p>
                          </div>
                        </div>
                        <span
                          className={cn(
                            "stamp shrink-0 tabular-nums",
                            now === null
                              ? "text-ink/50"
                              : elapsedTone(order.created_at, now),
                          )}
                          title="Time since the order was placed"
                          suppressHydrationWarning
                        >
                          {now === null ? "—" : elapsedLabel(order.created_at, now)}
                        </span>
                      </div>

                      {order.customer_name && order.source !== "dine_in" && (
                        <p className="mt-2.5 truncate text-xs text-ink/50">
                          {order.customer_name}
                          {order.customer_phone
                            ? ` · ${order.customer_phone}`
                            : ""}
                        </p>
                      )}

                      <div className="tear-line mt-3 space-y-1.5 py-3">
                        {order.order_items.map((item) => (
                          <div key={item.id}>
                            <p className="text-[0.95rem] font-medium leading-snug text-ink">
                              <span className="mr-1.5 font-mono text-[0.82rem] text-ink/45">
                                {item.quantity}×
                              </span>
                              {item.name}
                            </p>
                            {item.notes && (
                              <p className="mt-0.5 pl-5 text-[0.72rem] leading-relaxed text-coral-deep/80">
                                {item.notes}
                              </p>
                            )}
                          </div>
                        ))}
                        {order.notes && (
                          <p className="mt-1 border-l-2 border-ink/15 pl-2.5 text-[0.72rem] leading-relaxed text-ink/55">
                            Note: {order.notes}
                          </p>
                        )}
                      </div>

                      <div className="mt-1 flex items-center justify-between gap-2">
                        <span className="font-mono text-[0.72rem] tabular-nums text-ink/45">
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
          className="fixed left-1/2 top-4 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-lg border border-coral/30 bg-paper px-4 py-3 text-sm font-medium text-coral-deep shadow-lg"
          role="status"
        >
          {toast}
        </div>
      )}
    </main>
  );
}
