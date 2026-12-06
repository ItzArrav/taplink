"use client";

import { useMemo, useState } from "react";
import type { OrderSource } from "@/types/database";
import {
  buttonClass,
  inputClass,
  labelClass,
  selectClass,
  textareaClass,
} from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { createPlatformOrder } from "@/app/venue/actions";

type PlatformSource = Exclude<OrderSource, "dine_in">;

const SOURCES: Array<{ value: PlatformSource; label: string }> = [
  { value: "swiggy", label: "Swiggy" },
  { value: "zomato", label: "Zomato" },
  { value: "magicpin", label: "Magicpin" },
  { value: "ondc", label: "ONDC" },
  { value: "phone", label: "Phone order" },
  { value: "website", label: "Own website" },
  { value: "other", label: "Other" },
];

export type PlatformCategory = { id: string; name: string };
export type PlatformMenuItem = {
  id: string;
  name: string;
  price: number;
  category_id: string | null;
  available: boolean;
};

export function PlatformOrderModal({
  categories,
  items,
  currency,
  onCreated,
  onClose,
}: {
  categories: PlatformCategory[];
  items: PlatformMenuItem[];
  currency: string;
  onCreated: (orderNo: number) => void;
  onClose: () => void;
}) {
  const [source, setSource] = useState<PlatformSource>("swiggy");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<"unpaid" | "paid">(
    "unpaid",
  );
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const availableItems = useMemo(
    () => items.filter((item) => item.available),
    [items],
  );

  const cartEntries = useMemo(
    () =>
      Object.entries(cart)
        .map(([itemId, quantity]) => {
          const item = availableItems.find((entry) => entry.id === itemId);
          if (!item || quantity < 1) return null;
          return { item, quantity };
        })
        .filter(
          (
            entry,
          ): entry is {
            item: PlatformMenuItem;
            quantity: number;
          } => Boolean(entry),
        ),
    [cart, availableItems],
  );

  const visibleGroups = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const matches = availableItems.filter(
      (item) =>
        !normalized ||
        item.name.toLowerCase().includes(normalized),
    );

    return categories
      .map((category) => ({
        category,
        items: matches.filter(
          (item) => item.category_id === category.id,
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [availableItems, categories, query]);

  const total = cartEntries.reduce(
    (sum, entry) => sum + entry.item.price * entry.quantity,
    0,
  );
  const count = cartEntries.reduce(
    (sum, entry) => sum + entry.quantity,
    0,
  );

  function changeQuantity(itemId: string, delta: number) {
    setCart((previous) => {
      const nextQuantity = Math.min(
        50,
        Math.max(0, (previous[itemId] ?? 0) + delta),
      );
      const next = { ...previous };
      if (nextQuantity === 0) delete next[itemId];
      else next[itemId] = nextQuantity;
      return next;
    });
  }

  async function handleSubmit() {
    if (submitting) return;
    if (!name.trim()) {
      setError("Enter the customer name.");
      return;
    }
    if (cartEntries.length === 0) {
      setError("Add at least one menu item.");
      return;
    }

    setError(null);
    setSubmitting(true);
    const result = await createPlatformOrder({
      source,
      customerName: name,
      customerPhone: phone,
      notes,
      paymentStatus,
      items: cartEntries.map((entry) => ({
        itemId: entry.item.id,
        quantity: entry.quantity,
        notes: "",
      })),
    });
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    onCreated(result.orderNo);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-[75] grid place-items-center bg-ink/55 p-4 backdrop-blur-sm">
      <div className="relative flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-y-auto overscroll-contain rounded-[2rem] border border-ink/10 bg-cream p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.16em] text-coral">
              External order
            </p>
            <h2 className="mt-1 font-display text-3xl text-ink">
              Add a platform order
            </h2>
            <p className="mt-1 text-sm text-ink/45">
              Enter a Swiggy, Zomato, phone, or ONDC order without a table
              session.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-ink/10 bg-paper text-xl text-ink/50 transition hover:text-ink"
            aria-label="Close platform order"
          >
            ×
          </button>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="space-y-3">
            <div>
              <label htmlFor="platform-source" className={labelClass}>
                Platform
              </label>
              <select
                id="platform-source"
                value={source}
                onChange={(event) =>
                  setSource(event.target.value as PlatformSource)
                }
                className={selectClass}
              >
                {SOURCES.map((entry) => (
                  <option key={entry.value} value={entry.value}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="platform-name" className={labelClass}>
                Customer name
              </label>
              <input
                id="platform-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Name on the order"
                className={inputClass}
                maxLength={80}
              />
            </div>

            <div>
              <label htmlFor="platform-phone" className={labelClass}>
                Phone <span className="font-normal normal-case">(optional)</span>
              </label>
              <input
                id="platform-phone"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="Mobile number"
                inputMode="tel"
                className={inputClass}
                maxLength={20}
              />
            </div>

            <div>
              <label htmlFor="platform-payment" className={labelClass}>
                Payment
              </label>
              <select
                id="platform-payment"
                value={paymentStatus}
                onChange={(event) =>
                  setPaymentStatus(event.target.value as "unpaid" | "paid")
                }
                className={selectClass}
              >
                <option value="unpaid">Collect later</option>
                <option value="paid">Prepaid</option>
              </select>
            </div>

            <div>
              <label htmlFor="platform-notes" className={labelClass}>
                Order note
              </label>
              <textarea
                id="platform-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Packing instructions, rider note, etc."
                className={textareaClass}
                rows={3}
                maxLength={500}
              />
            </div>
          </div>

          <div className="rounded-[1.5rem] border border-ink/10 bg-paper/80 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[0.6rem] font-bold uppercase tracking-[0.14em] text-ink/35">
                Add items
              </p>
              <span className="text-[0.65rem] font-semibold text-ink/35">
                {count} selected
              </span>
            </div>

            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search the menu…"
              className={inputClass + " mt-2"}
            />

            <div className="mt-3 max-h-[46dvh] space-y-3 overflow-y-auto pr-1">
              {visibleGroups.length === 0 && (
                <p className="rounded-2xl border border-dashed border-ink/15 px-4 py-8 text-center text-xs text-ink/35">
                  No available menu items match.
                </p>
              )}

              {visibleGroups.map((group) => (
                <div key={group.category.id}>
                  <p className="mb-1.5 text-[0.58rem] font-bold uppercase tracking-[0.12em] text-ink/30">
                    {group.category.name}
                  </p>
                  <div className="space-y-1.5">
                    {group.items.map((item) => {
                      const quantity = cart[item.id] ?? 0;
                      return (
                        <div
                          key={item.id}
                          className={cn(
                            "flex items-center justify-between gap-3 rounded-xl border px-3 py-2 transition",
                            quantity > 0
                              ? "border-forest/25 bg-forest/[0.055]"
                              : "border-ink/10 bg-white/55",
                          )}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-ink">
                              {item.name}
                            </p>
                            <p className="text-[0.6rem] text-ink/35">
                              {formatMoney(item.price, currency)}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => changeQuantity(item.id, -1)}
                              disabled={quantity === 0}
                              className="grid h-7 w-7 place-items-center rounded-full border border-ink/15 text-sm font-bold text-ink/60 transition disabled:opacity-30"
                              aria-label={`Remove one ${item.name}`}
                            >
                              −
                            </button>
                            <span className="w-5 text-center text-xs font-bold tabular-nums text-ink">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => changeQuantity(item.id, 1)}
                              className="grid h-7 w-7 place-items-center rounded-full bg-forest text-sm font-bold text-cream transition hover:bg-forest-deep"
                              aria-label={`Add one ${item.name}`}
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <p className="mt-4 rounded-2xl border border-coral/25 bg-coral/[0.07] px-4 py-3 text-sm font-semibold text-coral-deep">
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-col gap-3 rounded-[1.5rem] bg-forest-deep p-4 text-cream sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[0.6rem] font-bold uppercase tracking-[0.14em] text-cream/45">
              Order total
            </p>
            <p className="font-display text-2xl">
              {formatMoney(total, currency)}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className={buttonClass("dark-outline", "md")}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting || count === 0}
              onClick={() => void handleSubmit()}
              className={buttonClass("lime", "md")}
            >
              {submitting ? "Creating…" : "Create platform order"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
