"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, NfcIcon } from "@/components/icons";
import { StatusStamp } from "@/components/ui/table-mark";
import { cn } from "@/lib/cn";

const PHASES = [
  {
    label: "Tap",
    caption:
      "A guest taps the card or scans the QR code. The menu opens in their browser: no app, no sign-in.",
  },
  {
    label: "Order",
    caption: "They add a dish and send it to the kitchen from the table.",
  },
  {
    label: "Kitchen",
    caption:
      "The order prints as a kitchen ticket and starts moving across the board.",
  },
  {
    label: "Ready",
    caption:
      "The kitchen marks it ready and the guest's tracker flips to Ready too.",
  },
] as const;

const STEP_MS = 2600;

const PROGRESS_STEPS = ["Received", "Preparing", "Ready", "Served"];

const ORDER_ITEMS = [
  { name: "Masala dosa", price: "₹180" },
  { name: "Filter coffee", price: "₹120" },
];

export function LiveServiceDemo() {
  const [phase, setPhase] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [inView, setInView] = useState(true);
  const ref = useRef<HTMLDivElement | null>(null);

  // Respect reduced motion: rest on the final state, let the visitor press
  // Play or pick a step themselves.
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      if (media.matches) {
        setPlaying(false);
        setPhase((current) => (current < PHASES.length - 1 ? PHASES.length - 1 : current));
      }
    };
    apply();
    media.addEventListener?.("change", apply);
    return () => media.removeEventListener?.("change", apply);
  }, []);

  // Only run the loop while the demo is on screen.
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.2 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !inView) return;
    const timer = window.setInterval(() => {
      setPhase((current) => (current + 1) % PHASES.length);
    }, STEP_MS);
    return () => window.clearInterval(timer);
  }, [playing, inView]);

  function selectPhase(index: number) {
    setPhase(index);
    setPlaying(false);
  }

  const menuVisible = phase < 2;
  const isPreparing = phase === 2;
  const isReady = phase === 3;

  return (
    <div ref={ref} className="ticket relative overflow-hidden rounded-2xl p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[0.95rem] font-medium leading-tight text-ink">
            Live table service
          </p>
          <p className="mt-0.5 font-mono text-[0.68rem] text-ink/45">
            Demo workspace · Cafe Lumen
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPlaying((value) => !value)}
          aria-pressed={playing}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-ink/15 bg-paper px-3.5 text-[13px] font-medium text-ink/65 transition-colors duration-150 hover:border-ink/30 hover:text-ink active:scale-[0.985] motion-reduce:transform-none"
        >
          {playing ? "Pause demo" : "Play demo"}
          <span
            aria-hidden="true"
            className={cn(
              "inline-block h-2 w-2 rounded-[2px]",
              playing ? "bg-forest" : "bg-ink/25",
            )}
          />
        </button>
      </div>

      <p className="sr-only">
        Animated demo: a guest taps the card at Table 12 and the Cafe Lumen menu
        opens. They add a masala dosa and a filter coffee and place the order.
        The kitchen ticket appears and is marked preparing, then ready, and the
        guest tracker updates to ready.
      </p>

      {/* Stage */}
      <div
        aria-hidden="true"
        className="relative mt-5 grid gap-4 sm:grid-cols-2 sm:items-stretch"
      >
        {/* Phone */}
        <div className="relative mx-auto w-full max-w-[15rem]">
          <div className="rounded-[1.75rem] border border-ink/15 bg-paper p-2">
            <div className="relative flex h-[22rem] flex-col overflow-hidden rounded-[1.35rem] border border-ink/10 bg-cream/60 px-4 pb-4 pt-3">
              <div className="flex items-center justify-between font-mono text-[0.62rem] text-ink/40">
                <span>7:42 PM</span>
                <span>TapLink</span>
              </div>

              <div className="relative mt-3 flex-1">
                {/* Menu layer: phases 0 and 1 */}
                <div
                  className={cn(
                    "absolute inset-0 transition-all duration-500 ease-out motion-reduce:transition-none",
                    menuVisible
                      ? "translate-y-0 opacity-100"
                      : "pointer-events-none -translate-y-2 opacity-0",
                  )}
                >
                  <div
                    className={cn(
                      "flex items-center gap-2 rounded-lg border border-forest/20 bg-forest/[0.05] px-2.5 py-2 text-[11px] leading-snug text-forest transition-opacity duration-500 motion-reduce:transition-none",
                      phase === 0 ? "opacity-100" : "opacity-0",
                    )}
                  >
                    <NfcIcon className="h-3.5 w-3.5 shrink-0" />
                    Tap or scan the card to open the menu
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <p className="text-[0.95rem] font-medium leading-tight text-ink">
                      Cafe Lumen
                    </p>
                    <span className="font-mono text-[0.6rem] text-ink/40">
                      Dine-in menu
                    </span>
                  </div>

                  <div className="mt-3 space-y-2">
                    {ORDER_ITEMS.map((item) => (
                      <div
                        key={item.name}
                        className={cn(
                          "rounded-lg border bg-paper p-2.5 transition-colors duration-300",
                          phase >= 1 ? "border-forest/30" : "border-ink/10",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[0.8rem] font-medium leading-tight text-ink">
                              {item.name}
                            </p>
                            <p className="mt-0.5 font-mono text-[0.66rem] text-ink/50">
                              {item.price}
                            </p>
                          </div>
                          {phase >= 1 ? (
                            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-forest font-mono text-[0.7rem] text-cream">
                              1
                            </span>
                          ) : (
                            <span className="grid h-7 shrink-0 place-items-center rounded-md bg-forest px-2.5 text-[0.68rem] font-medium text-cream">
                              Add
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Order status layer: phases 2 and 3 */}
                <div
                  className={cn(
                    "absolute inset-0 transition-all duration-500 ease-out motion-reduce:transition-none",
                    !menuVisible
                      ? "translate-y-0 opacity-100"
                      : "pointer-events-none translate-y-2 opacity-0",
                  )}
                >
                  <p className="font-mono text-[0.62rem] text-ink/45">
                    Order #0042
                  </p>
                  <p className="mt-1.5 text-[1.05rem] font-medium leading-tight text-ink">
                    {isReady ? "Ready to serve" : "Preparing your order"}
                  </p>
                  <div className="mt-3 grid w-fit">
                    <StatusStamp
                      status="preparing"
                      className={cn(
                        "col-start-1 row-start-1 transition-opacity duration-300",
                        isPreparing ? "opacity-100" : "opacity-0",
                      )}
                    />
                    <StatusStamp
                      status="ready"
                      className={cn(
                        "col-start-1 row-start-1 transition-opacity duration-300",
                        isReady ? "opacity-100" : "opacity-0",
                      )}
                    />
                  </div>
                  <p className="mt-3 text-[0.76rem] leading-relaxed text-ink/55">
                    {isReady
                      ? "A waiter is bringing order #0042 to your table."
                      : "The kitchen has your order and is cooking it now."}
                  </p>
                  <div className="mt-4 grid grid-cols-4 gap-1.5">
                    {PROGRESS_STEPS.map((label, index) => {
                      const reached = isReady ? index <= 2 : index <= 1;
                      const current = isReady ? index === 2 : index === 1;
                      return (
                        <div key={label}>
                          <div
                            className={cn(
                              "h-[3px] rounded-sm transition-colors duration-500",
                              current
                                ? "bg-forest"
                                : reached
                                  ? "bg-forest/40"
                                  : "bg-ink/10",
                            )}
                          />
                          <p
                            className={cn(
                              "mt-1.5 text-[9px] leading-tight transition-colors duration-300",
                              current
                                ? "text-ink"
                                : reached
                                  ? "text-ink/55"
                                  : "text-ink/35",
                            )}
                          >
                            {label}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                  <div
                    className={cn(
                      "mt-4 flex items-center gap-2 rounded-lg border border-forest/20 bg-forest/[0.05] px-2.5 py-2 text-[11px] text-forest transition-opacity duration-500 motion-reduce:transition-none",
                      isReady ? "opacity-100" : "opacity-0",
                    )}
                  >
                    <CheckIcon className="h-3.5 w-3.5 shrink-0" />
                    Order #0042 is on its way
                  </div>
                </div>
              </div>

              {/* Cart bar: phase 1 */}
              <div className="mt-3 h-[4.5rem]">
                <div
                  className={cn(
                    "rounded-lg bg-forest-deep px-3 py-2.5 text-cream transition-all duration-500 ease-out motion-reduce:transition-none",
                    phase === 1
                      ? "translate-y-0 opacity-100"
                      : "pointer-events-none translate-y-2 opacity-0",
                  )}
                >
                  <div className="space-y-0.5 text-[11px]">
                    {ORDER_ITEMS.map((item) => (
                      <div
                        key={item.name}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="text-cream/70">1 × {item.name}</span>
                        <span className="font-mono">{item.price}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex h-8 items-center justify-center rounded-md bg-cream text-[11px] font-medium text-forest-deep">
                    Place order · ₹300
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Kitchen board / ticket */}
        <div className="relative min-h-[17.5rem] sm:min-h-[23.5rem]">
          {/* Waiting state */}
          <div
            className={cn(
              "absolute inset-0 flex flex-col items-center justify-center rounded-xl border border-dashed border-ink/15 px-4 py-8 text-center transition-all duration-500 ease-out motion-reduce:transition-none",
              phase < 2
                ? "translate-y-0 opacity-100"
                : "pointer-events-none scale-[0.98] opacity-0",
            )}
          >
            <span className="grid h-9 w-9 place-items-center rounded-md border border-ink/10 bg-paper font-mono text-[0.66rem] text-ink/40">
              KOT
            </span>
            <p className="mt-3 text-[0.95rem] font-medium text-ink/70">
              {phase === 0 ? "Kitchen board is quiet" : "Order on its way"}
            </p>
            <p className="mt-1 max-w-[15rem] text-xs leading-relaxed text-ink/45">
              {phase === 0
                ? "When a guest orders from the table, the ticket appears here."
                : "Order #0042 from Table 12 is being sent to the kitchen."}
            </p>
          </div>

          {/* Kitchen ticket */}
          <div
            className={cn(
              "ticket absolute inset-0 flex flex-col rounded-xl p-4 transition-all duration-500 ease-out motion-reduce:transition-none",
              phase >= 2
                ? "translate-y-0 opacity-100"
                : "pointer-events-none translate-y-3 opacity-0",
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[0.66rem] text-ink/45">
                  KOT #0042
                </p>
                <p className="mt-0.5 text-[0.95rem] font-medium leading-tight text-ink">
                  Cafe Lumen · kitchen
                </p>
              </div>
              <div className="relative grid min-w-[5.25rem] justify-items-end">
                <StatusStamp
                  status="preparing"
                  className={cn(
                    "col-start-1 row-start-1 transition-opacity duration-300",
                    isPreparing ? "opacity-100" : "opacity-0",
                  )}
                />
                <StatusStamp
                  status="ready"
                  className={cn(
                    "col-start-1 row-start-1 transition-opacity duration-300",
                    isReady ? "opacity-100" : "opacity-0",
                  )}
                />
              </div>
            </div>

            <div className="tear-line mt-3 flex-1 space-y-1.5 py-3">
              {ORDER_ITEMS.map((item) => (
                <p
                  key={item.name}
                  className="text-[0.9rem] font-medium leading-snug text-ink"
                >
                  <span className="mr-1.5 font-mono text-[0.78rem] text-ink/45">
                    1×
                  </span>
                  {item.name}
                </p>
              ))}
              <p className="mt-2 border-l-2 border-ink/15 pl-2.5 text-[0.72rem] leading-relaxed text-ink/55">
                Table 12 · no onion
              </p>
            </div>

            <div className="tear-line flex items-center justify-between pt-3 font-mono text-[0.68rem] text-ink/45">
              <span>{isReady ? "06:40 elapsed" : "02:14 elapsed"}</span>
              <span>₹300</span>
            </div>
          </div>
        </div>
      </div>

      {/* Caption and step rail */}
      <div className="tear-line mt-5 pt-4">
        <p className="min-h-[2.75rem] text-sm leading-relaxed text-ink/65 sm:min-h-[2.5rem]">
          {PHASES[phase].caption}
        </p>
        <div
          className="mt-4 grid grid-cols-4 gap-2"
          role="group"
          aria-label="Demo steps"
        >
          {PHASES.map((item, index) => {
            const active = index === phase;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => selectPhase(index)}
                aria-pressed={active}
                aria-label={`Show step ${index + 1}: ${item.label}`}
                className="group min-h-10 text-left"
              >
                <span
                  className={cn(
                    "block h-[3px] w-full rounded-sm transition-colors duration-300",
                    index <= phase ? "bg-forest" : "bg-ink/10",
                  )}
                />
                <span
                  className={cn(
                    "mt-2 block font-mono text-[0.68rem] transition-colors duration-150",
                    active
                      ? "text-ink"
                      : "text-ink/45 group-hover:text-ink/70",
                  )}
                >
                  0{index + 1} {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
