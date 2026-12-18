"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type {
  GuestContext,
  GuestMessage,
  GuestOrder,
  OrderStatus,
  ServiceRequestType,
  SessionBill,
} from "@/types/database";
import {
  ArrowRightIcon,
  CheckIcon,
  CheckCircleIcon,
  PlusIcon,
  SearchIcon,
} from "@/components/icons";
import { ReceiptModal } from "@/components/dine/receipt-modal";
import { ChatModal } from "@/components/dine/chat-modal";
import { DietaryMark, MenuTagList } from "@/components/menu/menu-badges";
import { buttonClass, inputClass, labelClass } from "@/components/ui/styles";
import { TableMark, tableMarkLabel } from "@/components/ui/table-mark";
import { cn } from "@/lib/cn";
import { normalizeDietary } from "@/lib/menu-details";
import { menuThemeCssVars } from "@/lib/menu-themes";
import { useLivePoll } from "@/hooks/use-live-poll";
import {
  fetchGuestMessages,
  markGuestPaid,
  placeGuestOrder,
  requestGuestService,
  sendGuestMessage,
} from "./actions";

const STATUS_STEPS = ["received", "preparing", "ready", "served"] as const;
const STEP_LABELS = ["Received", "Preparing", "Ready", "Served"];

/** Cached dish photos are already web-sized; load them straight from the CDN. */
function isCachedDishPhoto(url: string | null | undefined) {
  return Boolean(url && url.startsWith("/dish-photo/"));
}

const STATUS_LABEL: Record<OrderStatus, string> = {
  received: "New",
  preparing: "Preparing",
  ready: "Ready",
  served: "Served",
  completed: "Completed",
  cancelled: "Cancelled",
};

const SERVICE_ACTIONS: Array<{
  type: ServiceRequestType;
  label: string;
}> = [
  { type: "waiter", label: "Call waiter" },
  { type: "water", label: "Water" },
  { type: "bill", label: "Bill please" },
  { type: "clean_table", label: "Clean table" },
];

type Toast = { message: string; tone: "success" | "error" };

function money(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `₹${Math.round(value)}`;
  }
}

function statusStep(status: OrderStatus) {
  if (status === "completed") return 4;
  const index = STATUS_STEPS.indexOf(
    status as (typeof STATUS_STEPS)[number],
  );
  return index === -1 ? 0 : index;
}

function paymentBadge(order: GuestOrder) {
  if (order.payment_status === "paid") {
    return {
      label: "Paid",
      className: "text-forest",
    };
  }
  if (order.payment_status === "pending_verification") {
    return {
      label: "UPI paid · staff checking",
      className: "text-[#8a6100]",
    };
  }
  return {
    label: "Payment pending",
    className: "text-coral-deep",
  };
}

function buildUpiUri({
  vpa,
  name,
  amount,
  note,
  reference,
  currency,
}: {
  vpa: string;
  name: string;
  amount: number;
  note: string;
  reference: string;
  currency: string;
}) {
  const params = new URLSearchParams({
    pa: vpa,
    pn: name,
    am: amount.toFixed(2),
    cu: currency,
    tn: note.slice(0, 80),
    tr: reference,
  });
  return `upi://pay?${params.toString()}`;
}

function OrderProgress({ status }: { status: OrderStatus }) {
  const step = statusStep(status);
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {STATUS_STEPS.map((state, index) => {
        const done = status === "completed" || index < step;
        const active = status !== "completed" && index === step;
        return (
          <div key={state} className="flex flex-col items-center gap-1.5">
            <span
              className={cn(
                "grid h-7 w-7 place-items-center rounded-md font-mono text-[0.7rem] font-semibold",
                done || active
                  ? "bg-forest text-cream"
                  : "bg-ink/[0.07] text-ink/40",
              )}
            >
              {done ? <CheckIcon className="h-3.5 w-3.5" /> : index + 1}
            </span>
            <span
              className={cn(
                "text-center text-[0.68rem] font-medium",
                active
                  ? "text-forest"
                  : done
                    ? "text-forest/60"
                    : "text-ink/30",
              )}
            >
              {STEP_LABELS[index]}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function GuestMenu({ context }: { context: GuestContext }) {
  const { venue, table, categories, items, guest_phone } = context;
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartNotes, setCartNotes] = useState<Record<string, string>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [payment, setPayment] = useState<{
    id: string;
    orderNo: number;
    total: number;
  } | null>(null);
  const [orders, setOrders] = useState<GuestOrder[]>(context.orders);
  const [bill, setBill] = useState<SessionBill | null>(context.bill);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState<GuestMessage[]>([]);
  const [chatSending, setChatSending] = useState(false);
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [utr, setUtr] = useState("");
  const [toast, setToast] = useState<Toast | null>(null);
  const [servicePending, setServicePending] = useState<string | null>(null);
  const [serviceSent, setServiceSent] = useState<string | null>(null);
  const [qrStatus, setQrStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [submitting, setSubmitting] = useState(false);
  const [paying, setPaying] = useState(false);

  const currency = venue.currency || "INR";
  const acceptingOrders = venue.accepting_orders;
  const initials = venue.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  const categoryOrder = useMemo(
    () => new Map(categories.map((entry, index) => [entry.id, index])),
    [categories],
  );

  const visibleGroups = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const matches = items
      .filter((item) => {
        const matchesCategory =
          category === "all" || item.category_id === category;
        const matchesQuery =
          !normalizedQuery ||
          item.name.toLowerCase().includes(normalizedQuery) ||
          (item.description ?? "").toLowerCase().includes(normalizedQuery);
        const matchesVeg =
          !vegOnly || normalizeDietary(item.dietary ?? undefined) === "veg";
        return matchesCategory && matchesQuery && matchesVeg;
      })
      .sort(
        (a, b) =>
          (categoryOrder.get(a.category_id ?? "") ?? 99) -
            (categoryOrder.get(b.category_id ?? "") ?? 99) ||
          a.sort_order - b.sort_order ||
          a.name.localeCompare(b.name),
      );

    const groups = categories
      .map((entry) => ({
        category: entry,
        items: matches.filter((item) => item.category_id === entry.id),
      }))
      .filter((group) => group.items.length > 0);

    // Items without a category should still be orderable rather than hidden.
    const knownCategoryIds = new Set(categories.map((entry) => entry.id));
    const uncategorised = matches.filter(
      (item) => !item.category_id || !knownCategoryIds.has(item.category_id),
    );
    if (uncategorised.length > 0) {
      groups.push({
        category: { id: "__more__", name: "More", sort_order: 9999 },
        items: uncategorised,
      });
    }
    return groups;
  }, [items, categories, category, categoryOrder, query, vegOnly]);

  const cartEntries = useMemo(
    () =>
      Object.entries(cart)
        .map(([itemId, quantity]) => {
          const item = items.find((entry) => entry.id === itemId);
          if (!item || quantity < 1) return null;
          return {
            item,
            quantity,
            notes: cartNotes[itemId] ?? "",
          };
        })
        .filter(
          (
            entry,
          ): entry is {
            item: (typeof items)[number];
            quantity: number;
            notes: string;
          } => Boolean(entry),
        ),
    [cart, cartNotes, items],
  );

  const cartCount = cartEntries.reduce(
    (sum, entry) => sum + entry.quantity,
    0,
  );
  const cartTotal = cartEntries.reduce(
    (sum, entry) => sum + entry.item.price * entry.quantity,
    0,
  );
  const latestOrder = orders[0] ?? null;
  const latestBadge = latestOrder ? paymentBadge(latestOrder) : null;

  const upiUri =
    payment && venue.upi_vpa
      ? buildUpiUri({
          vpa: venue.upi_vpa,
          name: venue.name,
          amount: payment.total,
          note: `Order #${payment.orderNo}`,
          reference: payment.id,
          currency,
        })
      : null;

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (payment) setQrStatus("loading");
  }, [payment]);

  useEffect(() => {
    if (!cartOpen && !payment) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [cartOpen, payment]);

  async function refreshGuestState() {
    try {
      const response = await fetch("/api/guest/state", {
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = (await response.json()) as {
        orders: GuestOrder[];
        bill: SessionBill | null;
      };
      if (Array.isArray(data.orders)) setOrders(data.orders);
      if ("bill" in data) setBill(data.bill);
    } catch {
      // Ignore; the poll will catch up.
    }
  }

  useLivePoll(refreshGuestState, { intervalMs: 4000, enabled: !bill });

  useLivePoll(
    async () => {
      const result = await fetchGuestMessages();
      if (result.ok) setMessages(result.messages);
    },
    { intervalMs: 4000, enabled: chatOpen },
  );

  async function handleSendChatMessage(body: string) {
    if (chatSending) return;
    setChatSending(true);
    const result = await sendGuestMessage(body);
    setChatSending(false);

    if (!result.ok) {
      setToast({ message: result.error, tone: "error" });
      return;
    }

    setMessages((previous) => [...previous, result.message]);
  }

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

  async function handleService(type: ServiceRequestType) {
    setServicePending(type);
    setServiceSent(null);
    const result = await requestGuestService(type);
    setServicePending(null);
    if (result.ok) {
      setServiceSent(type);
      window.setTimeout(() => {
        setServiceSent((current) => (current === type ? null : current));
      }, 2500);
    }
    setToast(
      result.ok
        ? {
            message: `${SERVICE_ACTIONS.find((entry) => entry.type === type)?.label ?? "Request"} sent to the team.`,
            tone: "success",
          }
        : { message: result.error, tone: "error" },
    );
  }

  async function handlePlaceOrder() {
    if (cartEntries.length === 0 || submitting) return;
    if (!acceptingOrders) {
      setToast({
        message: "This venue has paused new orders. Please ask the team.",
        tone: "error",
      });
      return;
    }

    if (!name.trim()) {
      setToast({ message: "Add your name before ordering.", tone: "error" });
      return;
    }
    if (phone.replace(/\D/g, "").length < 7) {
      setToast({ message: "Add a valid mobile number.", tone: "error" });
      return;
    }

    setSubmitting(true);
    const result = await placeGuestOrder({
      name,
      phone,
      notes: orderNotes,
      items: cartEntries.map((entry) => ({
        itemId: entry.item.id,
        quantity: entry.quantity,
        notes: entry.notes,
      })),
    });
    setSubmitting(false);

    if (!result.ok) {
      setToast({ message: result.error, tone: "error" });
      return;
    }

    setCart({});
    setCartNotes({});
    setOrderNotes("");
    setCartOpen(false);
    setPayment({
      id: result.order.order_id!,
      orderNo: result.order.order_no!,
      total: result.order.total!,
    });
    setToast({
      message: `Order #${result.order.order_no} sent to the kitchen.`,
      tone: "success",
    });
    void refreshGuestState();
  }

  async function handlePaymentDone() {
    if (!payment || paying) return;
    setPaying(true);
    const result = await markGuestPaid(payment.id, utr);
    setPaying(false);

    if (!result.ok) {
      setToast({ message: result.error, tone: "error" });
      return;
    }

    setPayment(null);
    setUtr("");
    setToast({
      message: "Payment submitted — the staff will verify it.",
      tone: "success",
    });
    void refreshGuestState();
  }

  const themeStyle = menuThemeCssVars(
    venue.menu_theme,
    venue.accent_color,
  ) as CSSProperties;

  return (
    <div
      className=" min-h-screen bg-cream pb-32"
      style={themeStyle}
      data-menu-theme={venue.menu_theme}
      data-menu-accent={venue.accent_color}
    >
      <div className="mx-auto w-full max-w-3xl">
        {/* Banner */}
        <div className="relative h-52 overflow-hidden bg-forest-deep sm:h-64">
          {venue.banner_url ? (
            <Image
              src={venue.banner_url}
              alt={`${venue.name} dining room`}
              fill
              priority
              quality={70}
              sizes="(max-width: 768px) 100vw, 768px"
              className="object-cover"
            />
          ) : (
            <div className="h-full w-full bg-forest-deep" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/20 to-transparent" />

          <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4 sm:p-5">
            <span className="inline-flex items-center gap-2 rounded-md border border-cream/20 bg-ink/30 py-1 pl-1 pr-2.5 text-[0.72rem] font-medium text-cream">
              <TableMark label={tableMarkLabel(table.name)} size="sm" />
              {table.name}
            </span>
            <span className="font-mono text-[0.66rem] text-cream/70">
              TapLink Dine
            </span>
          </div>

          <div className="absolute inset-x-0 bottom-0 flex items-end gap-3 p-4 sm:p-6">
            <div className="grid h-16 w-16 shrink-0 place-items-center rounded-lg border border-cream/25 bg-cream font-mono text-xl font-semibold text-forest-deep sm:h-20 sm:w-20 sm:text-2xl">
              {initials}
            </div>
            <div className="min-w-0 pb-0.5">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-2xl font-medium leading-tight text-cream sm:text-4xl">
                  {venue.name}
                </h1>
                <CheckCircleIcon className="h-5 w-5 shrink-0 text-cream sm:h-6 sm:w-6" />
              </div>
              <p className="mt-1 line-clamp-1 text-xs font-semibold text-cream/60 sm:text-xs">
                {venue.tagline ?? `${table.name} · Dine-in menu`}
              </p>
            </div>
          </div>
        </div>

        <main className="px-4 sm:px-6">
          {!acceptingOrders && !bill && (
            <div className="mt-5 rounded-lg border border-coral/25 bg-coral/[0.07] px-4 py-3 text-sm font-semibold leading-relaxed text-coral-deep">
              The kitchen has paused new orders for a moment. You can still
              browse the menu and call the team.
            </div>
          )}

          {/* Service requests */}
          {!bill && (
            <section aria-label="Quick service requests" className="pt-5">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SERVICE_ACTIONS.map((action) => (
                <button
                  key={action.type}
                  type="button"
                  onClick={() => void handleService(action.type)}
                  disabled={servicePending !== null}
                  className="flex h-10 items-center justify-center gap-2 rounded-lg border border-ink/10 bg-paper px-3 text-[13px] font-medium text-ink/75 transition hover:border-ink/25 hover:text-ink disabled:opacity-50"
                >
                  {servicePending === action.type ? (
                    "Sending…"
                  ) : serviceSent === action.type ? (
                    <>
                      Sent
                      <CheckIcon className="h-3.5 w-3.5 text-forest" />
                    </>
                  ) : (
                    action.label
                  )}
                </button>
              ))}
            </div>
            </section>
          )}

          {/* Current order */}
          {latestOrder && (
            <section className="ticket mt-5 rounded-xl p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[0.68rem] text-ink/40">
                    Current order
                  </p>
                  <h2 className="mt-1 text-xl font-medium leading-tight text-ink">
                    Order #{latestOrder.order_no} ·{" "}
                    {STATUS_LABEL[latestOrder.status]}
                  </h2>
                </div>
                <span
                  className={cn(
                    "stamp shrink-0",
                    latestBadge?.className,
                  )}
                >
                  {latestBadge?.label}
                </span>
              </div>

              <div className="mt-4 rounded-lg bg-cream/70 px-3 py-3">
                <OrderProgress status={latestOrder.status} />
              </div>

              {latestOrder.track_token && (
                <Link
                  href={`/order/${latestOrder.track_token}`}
                  className="mt-3 flex items-center justify-between rounded-lg border border-forest/20 px-4 py-3 text-sm font-medium text-forest transition hover:bg-forest/[0.05]"
                >
                  <span>Track live status</span>
                  <span aria-hidden>→</span>
                </Link>
              )}

              <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-ink/55">
                {latestOrder.items
                  .map((item) => `${item.quantity}× ${item.name}`)
                  .join(", ")}
                {" · "}
                <span className="font-semibold text-ink/70">
                  {money(latestOrder.total, currency)}
                </span>
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[0.7rem] text-ink/35">
                  Placed{" "}
                  {new Date(latestOrder.created_at).toLocaleTimeString(
                    "en-IN",
                    { hour: "numeric", minute: "2-digit" },
                  )}
                  {orders.length > 1
                    ? ` · ${orders.length} orders at this table`
                    : ""}
                </span>
                {latestOrder.payment_status === "unpaid" && (
                  <button
                    type="button"
                    onClick={() =>
                      setPayment({
                        id: latestOrder.id,
                        orderNo: latestOrder.order_no,
                        total: latestOrder.total,
                      })
                    }
                    className="rounded-md bg-forest px-3 py-1.5 text-[0.72rem] font-medium text-cream transition hover:bg-forest-deep"
                  >
                    Pay now
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setChatOpen(true)}
                className="mt-3 inline-flex items-center gap-2 rounded-md border border-forest/20 bg-forest/[0.05] px-4 py-2 text-[0.72rem] font-medium text-forest transition hover:bg-forest/10"
              >
                Chat with the team
              </button>
            </section>
          )}

          {/* Final bill */}
          {bill && (
            <section className="mt-5 rounded-xl border border-forest/15 bg-forest/[0.04] p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[0.7rem] font-semibold text-forest">
                    Final bill
                  </p>
                  <h2 className="mt-1 text-xl leading-tight text-ink">
                    Bill #{bill.bill_number} · Paid
                  </h2>
                </div>
                <span className="rounded-md bg-forest/10 px-2 py-0.5 text-[0.68rem] font-medium text-forest">
                  {bill.payment_method}
                </span>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-ink/55">
                {bill.items_snapshot.length}{" "}
                {bill.items_snapshot.length === 1 ? "item" : "items"} ·{" "}
                <span className="font-semibold text-ink/70">
                  {money(bill.grand_total, currency)}
                </span>
              </p>

              <button
                type="button"
                onClick={() => setReceiptOpen(true)}
                className="mt-3 rounded-md bg-forest px-4 py-2 text-[0.72rem] font-medium text-cream transition hover:bg-forest-deep"
              >
                View Final Bill
              </button>
            </section>
          )}

          {/* Search + categories */}
          <section className="mt-6">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/30" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search dishes, drinks…"
                className={cn(inputClass, "h-11 pl-11")}
                aria-label="Search the menu"
              />
            </div>

            <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={() => setCategory("all")}
                className={cn(
                  "min-h-10 shrink-0 rounded-lg border px-4 py-2 text-xs font-medium transition",
                  category === "all"
                    ? "border-forest bg-forest text-cream"
                    : "border-ink/10 bg-paper/70 text-ink/55 hover:border-forest/30",
                )}
              >
                All
              </button>
              {categories.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setCategory(entry.id)}
                  className={cn(
                    "min-h-10 shrink-0 rounded-lg border px-4 py-2 text-xs font-medium transition",
                    category === entry.id
                      ? "border-forest bg-forest text-cream"
                      : "border-ink/10 bg-paper/70 text-ink/55 hover:border-forest/30",
                  )}
                >
                  {entry.name}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setVegOnly((previous) => !previous)}
                aria-pressed={vegOnly}
                className={cn(
                  "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border px-4 py-2 text-xs font-medium transition",
                  vegOnly
                    ? "border-forest bg-forest/10 text-forest"
                    : "border-ink/10 bg-paper/70 text-ink/55 hover:border-forest/30",
                )}
              >
                <DietaryMark dietary="veg" size="sm" />
                Veg only
              </button>
            </div>
          </section>

          {/* Menu */}
          <section className="mt-4 space-y-7 pb-4">
            {visibleGroups.length === 0 ? (
              <div className="rounded-xl border border-ink/10 bg-paper p-8 text-center">
                <p className="text-xl font-medium text-ink/75">
                  Nothing matches those filters.
                </p>
                <p className="mt-1 text-xs text-ink/45">
                  Try a different dish, or clear the search and filters.
                </p>
              </div>
            ) : (
              visibleGroups.map((group) => (
                <div key={group.category.id}>
                  <div className="mb-3 flex items-end justify-between">
                    <h2 className="text-xl font-medium text-ink">
                      {group.category.name}
                    </h2>
                    <span className="font-mono text-[0.68rem] text-ink/40">
                      {group.items.length} items
                    </span>
                  </div>

                  <div className="space-y-3">
                    {group.items.map((item) => {
                      const quantity = cart[item.id] ?? 0;
                      return (
                        <article
                          key={item.id}
                          className={cn(
                            "flex gap-3 rounded-xl border border-ink/10 bg-paper p-3.5 sm:gap-4",
                            !item.available && "opacity-60",
                          )}
                        >
                          <div className="min-w-0 flex-1 py-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <DietaryMark dietary={item.dietary} />
                              <h3 className="text-[0.95rem] font-semibold text-ink">
                                {item.name}
                              </h3>
                              {!item.available && (
                                <span className="rounded-md bg-coral/10 px-2 py-0.5 text-[0.68rem] font-medium text-coral-deep">
                                  Sold out
                                </span>
                              )}
                            </div>
                            {item.tags.length > 0 && (
                              <MenuTagList tags={item.tags} className="mt-1.5" />
                            )}
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink/45">
                              {item.description}
                            </p>
                            <p className="mt-2 text-lg leading-none text-ink">
                              {money(item.price, currency)}
                            </p>
                          </div>

                          <div className="relative h-[7.2rem] w-[7.2rem] shrink-0 overflow-hidden rounded-lg bg-mist sm:h-32 sm:w-32">
                            {item.image_url ? (
                              <Image
                                src={item.image_url}
                                alt={item.name}
                                fill
                                quality={70}
                                sizes="(max-width: 640px) 115px, 128px"
                                unoptimized={isCachedDishPhoto(item.image_url)}
                                className="object-cover"
                              />
                            ) : (
                              <div className="h-full w-full bg-mist" />
                            )}

                            {item.available && (
                              <div className="absolute inset-x-2 bottom-2">
                                {quantity > 0 ? (
                                  <div className="flex h-11 items-center justify-between rounded-md border border-ink/10 bg-white px-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        changeQuantity(item.id, -1)
                                      }
                                      className="grid h-10 w-10 place-items-center rounded-md text-lg leading-none text-forest transition hover:bg-forest/10"
                                      aria-label={`Remove one ${item.name}`}
                                    >
                                      −
                                    </button>
                                    <span className="text-xs font-semibold text-ink">
                                      {quantity}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        changeQuantity(item.id, 1)
                                      }
                                      className="grid h-10 w-10 place-items-center rounded-md text-forest transition hover:bg-forest/10"
                                      aria-label={`Add one ${item.name}`}
                                    >
                                      <PlusIcon className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => changeQuantity(item.id, 1)}
                                    className="h-10 w-full rounded-md bg-forest text-[0.7rem] font-medium text-cream transition hover:bg-forest-deep"
                                    aria-label={`Add ${item.name} to order`}
                                  >
                                    Add
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </section>

          <div className="pb-4 pt-2 text-center text-[0.7rem] font-semibold text-ink/25">
            Powered by TapLink · {table.name}
          </div>
        </main>
      </div>

      {/* Cart bar */}
      {cartCount > 0 && !cartOpen && !payment && !bill && (
        <div className="safe-bottom-3 fixed inset-x-3 z-40 mx-auto max-w-2xl sm:safe-bottom-5">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="flex w-full items-center justify-between gap-4 rounded-xl bg-forest-deep px-4 py-3 text-left text-cream shadow-lift transition hover:bg-forest sm:px-5"
          >
            <span className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-md border border-cream/20 font-mono text-sm text-cream">
                {cartCount}
              </span>
              <span>
                <span className="block text-[0.68rem] text-cream/55">
                  Your order
                </span>
                <span className="block font-mono text-sm">
                  {money(cartTotal, currency)}
                </span>
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-cream">
              View cart
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </span>
          </button>
        </div>
      )}

      {/* Cart drawer */}
      {cartOpen && !bill && (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label="Close cart"
            onClick={() => setCartOpen(false)}
            className="absolute inset-0 bg-ink/45"
          />
          <div className="pb-safe-sheet absolute inset-x-0 bottom-0 max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-2xl bg-cream p-5 sm:inset-y-0 sm:left-auto sm:right-0 sm:w-full sm:max-w-md sm:rounded-none sm:p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <TableMark label={tableMarkLabel(table.name)} />
                <div>
                  <p className="font-mono text-[0.68rem] text-ink/45">
                    {table.name}
                  </p>
                  <h2 className="mt-1 text-2xl font-medium text-ink">
                    Your order
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="grid h-10 w-10 place-items-center rounded-lg border border-ink/10 bg-paper text-xl text-ink/50 transition hover:text-ink"
                aria-label="Close cart"
              >
                ×
              </button>
            </div>

            {cartEntries.length === 0 ? (
              <div className="mt-8 rounded-xl border border-ink/10 bg-paper p-8 text-center">
                <p className="text-xl font-medium text-ink/70">
                  Your cart is empty.
                </p>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  className={buttonClass("secondary", "sm", "mt-4")}
                >
                  Back to the menu
                </button>
              </div>
            ) : (
              <>
                <div className="mt-5 space-y-3">
                  {cartEntries.map(({ item, quantity, notes }) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-ink/10 bg-paper p-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-mist">
                          {item.image_url ? (
                            <Image
                              src={item.image_url}
                              alt={item.name}
                              fill
                              quality={70}
                              sizes="56px"
                              unoptimized={isCachedDishPhoto(item.image_url)}
                              className="object-cover"
                            />
                          ) : (
                            <div className="h-full w-full bg-mist" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                            <DietaryMark dietary={item.dietary} size="sm" />
                            <span className="truncate">{item.name}</span>
                          </p>
                          <p className="mt-0.5 text-xs text-ink/45">
                            {money(item.price * quantity, currency)}
                          </p>
                        </div>
                        <div className="flex h-11 items-center gap-1 rounded-md border border-ink/10 bg-white px-1">
                          <button
                            type="button"
                            onClick={() => changeQuantity(item.id, -1)}
                            className="grid h-10 w-10 place-items-center rounded-md text-lg text-forest"
                            aria-label={`Remove one ${item.name}`}
                          >
                            −
                          </button>
                          <span className="w-4 text-center text-xs font-semibold">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => changeQuantity(item.id, 1)}
                            className="grid h-10 w-10 place-items-center rounded-md text-forest"
                            aria-label={`Add one ${item.name}`}
                          >
                            <PlusIcon className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <input
                        value={notes}
                        onChange={(event) =>
                          setCartNotes((previous) => ({
                            ...previous,
                            [item.id]: event.target.value.slice(0, 200),
                          }))
                        }
                        placeholder="Add a note (less spicy, no onion…)"
                        className="mt-2 min-h-10 w-full rounded-lg border border-ink/10 bg-white/60 px-3 py-2 text-[0.7rem] text-ink outline-none placeholder:text-ink/30 focus:border-forest/40"
                      />
                    </div>
                  ))}
                </div>

                <div className="mt-5 space-y-3">
                  <div>
                    <label htmlFor="guest-name" className={labelClass}>
                      Your name
                    </label>
                    <input
                      id="guest-name"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      maxLength={80}
                      placeholder="Guest name"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="guest-phone" className={labelClass}>
                      Mobile number
                    </label>
                    <input
                      id="guest-phone"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      inputMode="tel"
                      maxLength={20}
                      placeholder="98765 43210"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="order-notes" className={labelClass}>
                      Order note{" "}
                      <span className="normal-case tracking-normal text-ink/30">
                        (optional)
                      </span>
                    </label>
                    <textarea
                      id="order-notes"
                      value={orderNotes}
                      onChange={(event) =>
                        setOrderNotes(event.target.value.slice(0, 500))
                      }
                      rows={2}
                      placeholder="Anything the kitchen should know?"
                      className={cn(inputClass, "resize-none")}
                    />
                  </div>
                </div>

                <div className="tear-line mt-6 pt-5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm text-ink/55">Total</span>
                    <span className="font-mono text-2xl tabular-nums text-ink">
                      {money(cartTotal, currency)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handlePlaceOrder()}
                    disabled={submitting || !acceptingOrders}
                    className={buttonClass("primary", "lg", "mt-3 w-full")}
                  >
                    {!acceptingOrders
                      ? "Orders are paused"
                      : submitting
                        ? "Sending to the kitchen…"
                        : `Place order & pay ${money(cartTotal, currency)}`}
                    {!submitting && acceptingOrders && (
                      <ArrowRightIcon className="h-4 w-4" />
                    )}
                  </button>
                  <p className="mt-2 text-center text-xs text-ink/45">
                    UPI payment is verified by the staff.
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Payment modal */}
      {payment && !bill && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-ink/50 p-4 backdrop-blur-sm">
          <div className="max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto overscroll-contain rounded-2xl border border-ink/10 bg-paper p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[0.68rem] text-ink/45">
                  Order #{payment.orderNo}
                </p>
                <h2 className="mt-1 text-3xl font-medium text-ink">
                  Pay {money(payment.total, currency)}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-ink/45">
                  Scan the QR in any UPI app, or open the app on this phone.
                  Then tap “Payment done”.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayment(null)}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-ink/10 bg-paper text-lg text-ink/45"
                aria-label="Close payment"
              >
                ×
              </button>
            </div>

            {upiUri ? (
              <>
                <div className="relative mx-auto mt-5 grid h-[214px] w-[214px] place-items-center rounded-lg border border-ink/10 bg-white p-3">
                  {qrStatus === "loading" && (
                    <span className="absolute inset-0 grid place-items-center text-xs text-ink/40">
                      Loading QR…
                    </span>
                  )}
                  {qrStatus === "error" ? (
                    <span className="px-3 text-center text-xs leading-relaxed text-coral-deep">
                      Couldn&apos;t load the QR code. Use “Open UPI app” below
                      or ask staff.
                    </span>
                  ) : (
                    <Image
                      key={payment.id}
                      src={`/api/qr?value=${encodeURIComponent(upiUri)}&format=svg`}
                      alt={`UPI QR code for ${money(payment.total, currency)}`}
                      width={190}
                      height={190}
                      unoptimized
                      className={qrStatus === "loading" ? "opacity-0" : "opacity-100"}
                      onLoad={() => setQrStatus("ready")}
                      onError={() => setQrStatus("error")}
                    />
                  )}
                </div>
                <a
                  href={upiUri}
                  className={buttonClass("primary", "md", "mt-4 w-full")}
                >
                  Open UPI app
                  <ArrowRightIcon className="h-4 w-4" />
                </a>
                <div className="mt-3">
                  <label htmlFor="upi-utr" className={labelClass}>
                    UPI reference{" "}
                    <span className="normal-case tracking-normal text-ink/30">
                      (optional)
                    </span>
                  </label>
                  <input
                    id="upi-utr"
                    value={utr}
                    onChange={(event) =>
                      setUtr(event.target.value.slice(0, 64))
                    }
                    placeholder="UTR / transaction ID"
                    className={inputClass}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handlePaymentDone()}
                  disabled={paying}
                  className={buttonClass("primary", "lg", "mt-3 w-full")}
                >
                  {paying ? "Recording…" : "Payment done"}
                </button>
              </>
            ) : (
              <div className="mt-5 rounded-2xl border border-forest/15 bg-forest/[0.05] p-4 text-sm leading-relaxed text-forest">
                This venue hasn&apos;t connected UPI yet. Your order is in —
                please pay at the counter.
              </div>
            )}

            <button
              type="button"
              onClick={() => setPayment(null)}
              className="mt-3 w-full text-center text-xs font-semibold text-ink/40 transition hover:text-ink/70"
            >
              I&apos;ll pay at the counter
            </button>
          </div>
        </div>
      )}

      {/* Final bill receipt */}
      {bill && receiptOpen && (
        <ReceiptModal
          bill={bill}
          venueName={venue.name}
          tableName={table.name}
          currency={currency}
          guestPhone={guest_phone}
          onClose={() => setReceiptOpen(false)}
        />
      )}

      {/* Table chat */}
      {chatOpen && (
        <ChatModal
          title={table.name}
          subtitle={`${venue.name} · replies show up here`}
          messages={messages}
          senderRole="guest"
          sending={chatSending}
          onSend={handleSendChatMessage}
          onClose={() => setChatOpen(false)}
        />
      )}

      {/* Toast */}
      {toast && (
        <div
          className={cn(
            "fixed left-1/2 top-4 z-[70] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-lg",
            toast.tone === "success"
              ? "border-forest/20 bg-forest text-cream"
              : "border-coral/30 bg-coral text-white",
          )}
          role="status"
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
