"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightIcon, CheckIcon } from "@/components/icons";
import { ReceiptModal } from "@/components/dine/receipt-modal";
import { SettleBillModal } from "@/components/dine/settle-bill-modal";
import { ChatModal } from "@/components/dine/chat-modal";
import {
  PlatformOrderModal,
  type PlatformCategory,
  type PlatformMenuItem,
} from "@/components/dine/platform-order-modal";
import { buttonClass } from "@/components/ui/styles";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/cn";
import { useLivePoll } from "@/hooks/use-live-poll";
import type {
  BillPaymentMethod,
  BillRow,
  GuestMessage,
  OrderStatus,
  PaymentStatus,
  ServiceRequestType,
  SessionBill,
  StaffOrder,
  StaffServiceRequest,
  VenueRow,
} from "@/types/database";
import {
  completeServiceRequest,
  fetchStaffMessages,
  markStaffMessagesRead,
  revokeBillReceipt,
  sendStaffMessage,
  setAcceptingOrders,
  settleSessionBill,
  updateOrderStatus,
  updatePaymentStatus,
  type SettleBillResult,
  type StaffActionResult,
} from "./actions";

const TABS = [
  { key: "all", label: "All" },
  { key: "received", label: "New" },
  { key: "preparing", label: "Preparing" },
  { key: "ready", label: "Ready" },
  { key: "served", label: "Served" },
  { key: "unpaid", label: "Unpaid" },
  { key: "platform", label: "Platform" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

const PAYMENT_META: Record<
  PaymentStatus,
  { label: string; className: string }
> = {
  unpaid: { label: "Unpaid", className: "bg-coral/[0.08] text-coral-deep" },
  pending_verification: {
    label: "UPI · verify",
    className: "bg-[#fff4d6] text-[#8a6100]",
  },
  paid: { label: "Paid", className: "bg-forest/10 text-forest" },
  refunded: { label: "Refunded", className: "bg-ink/[0.06] text-ink/45" },
};

const REQUEST_META: Record<
  ServiceRequestType,
  { label: string; emoji: string }
> = {
  water: { label: "Water", emoji: "💧" },
  bill: { label: "Bill please", emoji: "🧾" },
  waiter: { label: "Call waiter", emoji: "🛎️" },
  clean_table: { label: "Clean table", emoji: "🧹" },
  other: { label: "Request", emoji: "🔔" },
};

const NEXT_ACTION: Partial<
  Record<OrderStatus, { label: string; status: OrderStatus }>
> = {
  received: { label: "Accept & prepare", status: "preparing" },
  preparing: { label: "Mark ready", status: "ready" },
  ready: { label: "Mark served", status: "served" },
  served: { label: "Complete", status: "completed" },
};

type Toast = { message: string; tone: "success" | "error" };

function timeLabel(value: string) {
  return new Date(value).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function sourceLabel(source: StaffOrder["source"]) {
  if (source === "dine_in") return null;
  return source.charAt(0).toUpperCase() + source.slice(1);
}

function OrderCard({
  order,
  busyKey,
  onStatus,
  onPayment,
  onPrint,
  currency,
}: {
  order: StaffOrder;
  busyKey: string | null;
  onStatus: (orderId: string, status: OrderStatus) => void;
  onPayment: (orderId: string, status: PaymentStatus, method?: string) => void;
  onPrint: (order: StaffOrder) => void;
  currency: string;
}) {
  const payment = PAYMENT_META[order.payment_status];
  const next = NEXT_ACTION[order.status];
  const orderBusy = busyKey?.startsWith(order.id);
  const platform = sourceLabel(order.source);
  const canReprint =
    order.status !== "received" && order.status !== "cancelled";

  return (
    <article
      className={cn(
        "flex h-full flex-col rounded-[1.6rem] border border-ink/10 bg-paper/90 p-4 shadow-[0_18px_40px_-34px_rgba(24,36,28,0.45)] transition",
        order.status === "received" && "ring-1 ring-coral/20",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-forest-deep px-2.5 py-1 text-[0.6rem] font-bold uppercase tracking-[0.1em] text-cream">
              {order.source === "dine_in"
                ? (order.table_name ?? "Table")
                : "Platform"}
            </span>
            <span className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-ink/35">
              Order #{order.order_no}
            </span>
            {platform && (
              <span className="rounded-full border border-ink/10 bg-white/60 px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.08em] text-ink/45">
                {platform}
              </span>
            )}
          </div>
          <p className="mt-2 text-[0.68rem] text-ink/35">
            {timeLabel(order.created_at)}
            {order.customer_name ? ` · ${order.customer_name}` : ""}
            {order.customer_phone ? ` · ${order.customer_phone}` : ""}
          </p>
        </div>
      </div>

      <div className="mt-3 flex-1 space-y-1.5 border-y border-ink/[0.07] py-3">
        {order.order_items.map((item) => (
          <div key={item.id} className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">
                <span className="mr-1.5 text-ink/40">{item.quantity}×</span>
                {item.name}
              </p>
              {item.notes && (
                <p className="mt-0.5 pl-5 text-[0.65rem] italic leading-relaxed text-coral-deep/70">
                  {item.notes}
                </p>
              )}
            </div>
            <span className="shrink-0 text-xs font-semibold text-ink/45">
              {formatMoney(item.price * item.quantity, currency)}
            </span>
          </div>
        ))}
        {order.notes && (
          <p className="mt-1 rounded-xl bg-ink/[0.04] px-2.5 py-1.5 text-[0.65rem] leading-relaxed text-ink/50">
            Note: {order.notes}
          </p>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-[0.55rem] font-bold uppercase tracking-[0.12em] text-ink/30">
            Total
          </p>
          <p className="font-display text-xl leading-none text-ink">
            {formatMoney(order.total, currency)}
          </p>
        </div>
        <span
          className={cn(
            "rounded-full px-2.5 py-1 text-[0.58rem] font-bold uppercase tracking-[0.08em]",
            payment.className,
          )}
        >
          {payment.label}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {next && (
          <button
            type="button"
            disabled={Boolean(orderBusy)}
            onClick={() => onStatus(order.id, next.status)}
            className={buttonClass(
              next.status === "completed" ? "primary" : "lime",
              "sm",
              "flex-1",
            )}
          >
            {orderBusy ? "Updating…" : next.label}
            {!orderBusy && <CheckIcon className="h-3.5 w-3.5" />}
          </button>
        )}

        {order.status === "received" && (
          <button
            type="button"
            disabled={Boolean(orderBusy)}
            onClick={() => onStatus(order.id, "cancelled")}
            className={buttonClass("danger", "sm")}
          >
            Decline
          </button>
        )}

        {canReprint && (
          <button
            type="button"
            disabled={Boolean(orderBusy)}
            onClick={() => onPrint(order)}
            className={buttonClass("secondary", "sm")}
            title="Reprint the kitchen order ticket"
          >
            🖨 KOT
          </button>
        )}

        {order.payment_status === "pending_verification" && (
          <button
            type="button"
            disabled={Boolean(orderBusy)}
            onClick={() => onPayment(order.id, "paid", "upi")}
            className={buttonClass("secondary", "sm")}
          >
            Verify UPI
          </button>
        )}

        {order.payment_status === "unpaid" &&
          order.status !== "cancelled" &&
          order.status !== "completed" && (
            <button
              type="button"
              disabled={Boolean(orderBusy)}
              onClick={() => onPayment(order.id, "paid", "cash")}
              className={buttonClass("secondary", "sm")}
            >
              Mark paid
            </button>
          )}

        {order.status === "completed" && order.payment_status === "paid" && (
          <span className="inline-flex items-center gap-1.5 px-1 text-[0.62rem] font-bold text-forest/60">
            <CheckIcon className="h-3.5 w-3.5" />
            Settled
          </span>
        )}
      </div>
    </article>
  );
}

function KotTicket({
  order,
  venueName,
}: {
  order: StaffOrder;
  venueName: string;
}) {
  const tableLabel =
    order.source === "dine_in"
      ? [order.table_name ?? "Table", order.table_zone]
          .filter(Boolean)
          .join(" · ")
      : (sourceLabel(order.source) ?? "Platform");

  return (
    <div className="kot-ticket">
      <div className="kot-head">
        <div className="kot-brand">{venueName}</div>
        <div className="kot-title">KITCHEN ORDER TICKET</div>
        <div className="kot-meta">KOT #{order.order_no}</div>
      </div>
      <div className="kot-divider" />
      <div className="kot-row">
        <span>Table / Room</span>
        <span>{tableLabel}</span>
      </div>
      <div className="kot-row">
        <span>Time</span>
        <span>{timeLabel(order.created_at)}</span>
      </div>
      <div className="kot-divider" />
      <div className="kot-items">
        {order.order_items.map((item) => (
          <div className="kot-item" key={item.id}>
            <span className="kot-qty">{item.quantity}×</span>
            <span className="kot-name">{item.name}</span>
          </div>
        ))}
      </div>
      <div className="kot-divider" />
      {order.order_items.some((item) => item.notes) && (
        <div className="kot-notes">
          {order.order_items
            .filter((item) => item.notes)
            .map((item) => (
              <p key={item.id}>
                <strong>{item.name}:</strong> {item.notes}
              </p>
            ))}
        </div>
      )}
      {order.notes && (
        <div className="kot-order-note">
          <strong>Note:</strong> {order.notes}
        </div>
      )}
      <div className="kot-footer">Powered by TapLink</div>
    </div>
  );
}

export function VenueOrders({
  venue,
  orders: initialOrders,
  requests: initialRequests,
  bills: initialBills,
  platformCategories,
  platformItems,
  demoTableCode,
}: {
  venue: Pick<
    VenueRow,
    | "id"
    | "name"
    | "slug"
    | "banner_url"
    | "currency"
    | "upi_vpa"
    | "accepting_orders"
  >;
  orders: StaffOrder[];
  requests: StaffServiceRequest[];
  bills: BillRow[];
  platformCategories: PlatformCategory[];
  platformItems: PlatformMenuItem[];
  demoTableCode: string | null;
}) {
  const router = useRouter();
  const [orders, setOrders] = useState(initialOrders);
  const [requests, setRequests] = useState(initialRequests);
  const [bills, setBills] = useState(initialBills);
  const [tab, setTab] = useState<TabKey>("all");
  const [alarmEnabled, setAlarmEnabled] = useState(false);
  const [autoPrintKot, setAutoPrintKot] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [printOrder, setPrintOrder] = useState<StaffOrder | null>(null);
  const [settleSessionId, setSettleSessionId] = useState<string | null>(null);
  const [receiptBill, setReceiptBill] = useState<SessionBill | null>(null);
  const [revokingReceipt, setRevokingReceipt] = useState(false);
  const [chatSessionId, setChatSessionId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<GuestMessage[]>([]);
  const [chatSending, setChatSending] = useState(false);
  const [platformOpen, setPlatformOpen] = useState(false);
  const [acceptingOrders, setAcceptingOrdersValue] = useState(
    venue.accepting_orders,
  );
  const [acceptingBusy, setAcceptingBusy] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const hasUnacceptedOrders = orders.some(
    (order) => order.status === "received",
  );

  const billBySession = useMemo(
    () => new Map(bills.map((bill) => [bill.session_id, bill])),
    [bills],
  );

  const sessionGroups = useMemo(() => {
    const groups = new Map<
      string,
      {
        sessionId: string;
        tableId: string;
        tableName: string;
        orders: StaffOrder[];
        total: number;
        customerPhone: string | null;
        bill: BillRow | null;
      }
    >();

    for (const order of orders) {
      if (order.status === "cancelled" || order.source !== "dine_in") continue;

      const existing = groups.get(order.session_id) ?? {
        sessionId: order.session_id,
        tableId: order.table_id,
        tableName: order.table_name ?? "Table",
        orders: [],
        total: 0,
        customerPhone: order.customer_phone ?? null,
        bill: billBySession.get(order.session_id) ?? null,
      };

      existing.orders.push(order);
      existing.total += order.total;
      if (!existing.customerPhone && order.customer_phone) {
        existing.customerPhone = order.customer_phone;
      }

      groups.set(order.session_id, existing);
    }

    return Array.from(groups.values());
  }, [orders, billBySession]);

  const counts = useMemo(() => {
    const result: Record<TabKey, number> = {
      all: orders.length,
      received: 0,
      preparing: 0,
      ready: 0,
      served: 0,
      unpaid: 0,
      platform: 0,
    };
    for (const order of orders) {
      if (order.status !== "cancelled" && order.status !== "completed") {
        result[order.status] += 1;
      }
      if (
        order.payment_status !== "paid" &&
        order.status !== "cancelled"
      ) {
        result.unpaid += 1;
      }
      if (order.source !== "dine_in") result.platform += 1;
    }
    return result;
  }, [orders]);

  const visibleOrders = useMemo(() => {
    switch (tab) {
      case "all":
        return orders;
      case "unpaid":
        return orders.filter(
          (order) =>
            order.payment_status !== "paid" && order.status !== "cancelled",
        );
      case "platform":
        return orders.filter((order) => order.source !== "dine_in");
      default:
        return orders.filter((order) => order.status === tab);
    }
  }, [orders, tab]);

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

  const playAlarmChime = useCallback(() => {
    const context = getAudioContext();
    if (!context) return;

    const now = context.currentTime;
    const tone = (frequency: number, start: number, duration: number) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.09, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    };

    tone(880, now, 0.22);
    tone(660, now + 0.26, 0.22);
  }, [getAudioContext]);

  useEffect(() => {
    if (!alarmEnabled || !hasUnacceptedOrders) return;
    playAlarmChime();
    const timer = window.setInterval(playAlarmChime, 3000);
    return () => window.clearInterval(timer);
  }, [alarmEnabled, hasUnacceptedOrders, playAlarmChime]);

  useEffect(() => {
    setOrders(initialOrders);
  }, [initialOrders]);

  useEffect(() => {
    setRequests(initialRequests);
  }, [initialRequests]);

  useEffect(() => {
    setBills(initialBills);
  }, [initialBills]);

  useLivePoll(
    async () => {
      const response = await fetch("/api/venue/live?scope=board", {
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = (await response.json()) as {
        orders?: StaffOrder[];
        requests?: StaffServiceRequest[];
        bills?: BillRow[];
      };
      if (Array.isArray(data.orders)) setOrders(data.orders);
      if (Array.isArray(data.requests)) setRequests(data.requests);
      if (Array.isArray(data.bills)) setBills(data.bills);
    },
    {
      intervalMs: 6000,
      enabled:
        !busyKey &&
        !platformOpen &&
        !settleSessionId &&
        !receiptBill &&
        !chatSessionId &&
        !printOrder,
    },
  );

  useLivePoll(
    async () => {
      if (!chatSessionId) return;
      const result = await fetchStaffMessages(chatSessionId);
      if (!result.ok) return;
      setChatMessages(result.messages);
      void markStaffMessagesRead(chatSessionId);
    },
    { intervalMs: 4000, enabled: Boolean(chatSessionId) },
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    setAcceptingOrdersValue(venue.accepting_orders);
  }, [venue.accepting_orders]);

  useEffect(() => {
    return () => {
      const context = audioContextRef.current;
      if (context) {
        void context.close();
        audioContextRef.current = null;
      }
    };
  }, []);

  async function runAction(
    key: string,
    action: () => Promise<StaffActionResult>,
  ): Promise<StaffActionResult> {
    if (busyKey) {
      return { ok: false, error: "Another update is in progress." };
    }
    setBusyKey(key);
    const result = await action();
    setBusyKey(null);
    if (!result.ok) {
      setToast({ message: result.error, tone: "error" });
      return result;
    }
    router.refresh();
    return result;
  }

  async function toggleAcceptingOrders() {
    if (acceptingBusy) return;
    const next = !acceptingOrders;
    setAcceptingBusy(true);
    const result = await setAcceptingOrders(next);
    setAcceptingBusy(false);
    if (!result.ok) {
      setToast({ message: result.error, tone: "error" });
      return;
    }
    setAcceptingOrdersValue(next);
    setToast({
      message: next
        ? "Guest ordering is open again."
        : "Guest ordering paused. Existing sessions can still settle.",
      tone: "success",
    });
    router.refresh();
  }

  function toggleAlarm() {
    if (!alarmEnabled) {
      getAudioContext();
    }
    setAlarmEnabled((value) => !value);
  }

  function toggleAutoPrintKot() {
    setAutoPrintKot((value) => !value);
  }

  function printKot(order: StaffOrder) {
    setPrintOrder(order);
    window.setTimeout(() => {
      window.print();
      setPrintOrder(null);
    }, 0);
  }

  async function handleRevokeReceipt() {
    if (!receiptBill || revokingReceipt) return;
    if (
      !window.confirm(
        "Revoke this receipt link? Anyone with the old link will no longer be able to open it.",
      )
    ) {
      return;
    }

    setRevokingReceipt(true);
    const result = await revokeBillReceipt(receiptBill.id);
    setRevokingReceipt(false);
    if (!result.ok) {
      setToast({ message: result.error, tone: "error" });
      return;
    }

    setBills((previous) =>
      previous.map((bill) =>
        bill.id === receiptBill.id
          ? {
              ...bill,
              public_token_revoked_at: new Date().toISOString(),
            }
          : bill,
      ),
    );
    setReceiptBill(null);
    setToast({ message: "Receipt link revoked.", tone: "success" });
    router.refresh();
  }

  async function handleStatus(orderId: string, status: OrderStatus) {
    const result = await runAction(`${orderId}:status`, () =>
      updateOrderStatus(orderId, status),
    );
    if (result.ok && status === "preparing" && autoPrintKot) {
      const order = orders.find((entry) => entry.id === orderId);
      if (order) {
        printKot(order);
      }
    }
  }

  async function handleSettleBill({
    sessionId,
    taxAmount,
    discountAmount,
    paymentMethod,
  }: {
    sessionId: string;
    taxAmount: number;
    discountAmount: number;
    paymentMethod: BillPaymentMethod;
  }) {
    if (busyKey) return;

    setBusyKey(`${sessionId}:settle`);
    const result: SettleBillResult = await settleSessionBill(
      sessionId,
      taxAmount,
      discountAmount,
      paymentMethod,
    );
    setBusyKey(null);

    if (!result.ok) {
      setToast({ message: result.error, tone: "error" });
      return;
    }

    setSettleSessionId(null);
    setReceiptBill(result.bill);
    setToast({
      message: `Bill #${result.bill.bill_number} settled.`,
      tone: "success",
    });
    router.refresh();
  }

  async function openStaffChat(sessionId: string) {
    setChatSessionId(sessionId);
    setChatMessages([]);

    const messagesResult = await fetchStaffMessages(sessionId);
    if (messagesResult.ok) {
      setChatMessages(messagesResult.messages);
      void markStaffMessagesRead(sessionId);
    } else {
      setToast({ message: messagesResult.error, tone: "error" });
    }
  }

  async function handleSendStaffChatMessage(body: string) {
    if (!chatSessionId || chatSending) return;

    setChatSending(true);
    const result = await sendStaffMessage(chatSessionId, body);
    setChatSending(false);

    if (!result.ok) {
      setToast({ message: result.error, tone: "error" });
      return;
    }

    setChatMessages((previous) => [...previous, result.message]);
  }

  return (
    <main className="container-page animate-rise py-7 sm:py-9">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-4xl leading-none text-ink sm:text-5xl">
            Orders
          </h1>
          <p className="mt-2 text-sm text-ink/45">
            Tables, platform orders, and bills in one place.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void toggleAcceptingOrders()}
            disabled={acceptingBusy}
            className={buttonClass(
              "secondary",
              "sm",
              acceptingOrders
                ? "border-forest/30 text-forest"
                : "border-coral/30 text-coral-deep",
            )}
            aria-pressed={acceptingOrders}
            title={
              acceptingOrders
                ? "Pause new guest orders"
                : "Start accepting new guest orders"
            }
          >
            {acceptingBusy
              ? "Updating…"
              : acceptingOrders
                ? "Accepting orders"
                : "Orders paused"}
          </button>
          <button
            type="button"
            onClick={toggleAlarm}
            className={buttonClass(
              "secondary",
              "sm",
              alarmEnabled ? "border-forest/30 text-forest" : "",
            )}
            aria-pressed={alarmEnabled}
            title={
              alarmEnabled
                ? "Mute the repeating new-order alarm"
                : "Turn on a repeating alarm while any order is unaccepted"
            }
          >
            {alarmEnabled ? "Alarm on" : "Alarm off"}
          </button>
          <button
            type="button"
            onClick={toggleAutoPrintKot}
            className={buttonClass(
              "secondary",
              "sm",
              autoPrintKot ? "border-forest/30 text-forest" : "",
            )}
            aria-pressed={autoPrintKot}
            title={
              autoPrintKot
                ? "Stop auto-printing the KOT when an order is accepted"
                : "Auto-print the KOT when an order is accepted"
            }
          >
            {autoPrintKot ? "Auto-KOT on" : "Auto-KOT off"}
          </button>
          <button
            type="button"
            onClick={() => setPlatformOpen(true)}
            className={buttonClass("secondary", "sm")}
          >
            + Platform order
          </button>
          <Link
            href="/venue/kitchen"
            target="_blank"
            className={buttonClass("secondary", "sm")}
          >
            Kitchen display
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/venue/menu"
            className={buttonClass("secondary", "sm")}
          >
            Manage menu
          </Link>
          {demoTableCode && (
            <Link
              href={`/t/${demoTableCode}`}
              target="_blank"
              className={buttonClass("secondary", "sm")}
            >
              Open guest menu
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>

      {requests.length > 0 && (
        <section className="mt-6 rounded-[1.5rem] border border-coral/20 bg-coral/[0.045] p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[0.6rem] font-bold uppercase tracking-[0.16em] text-coral">
                Guest requests
              </p>
              <h2 className="mt-0.5 font-display text-xl text-ink">
                {requests.length} pending
              </h2>
            </div>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {requests.map((request) => {
              const meta = REQUEST_META[request.type];
              const key = `request:${request.id}`;
              return (
                <div
                  key={request.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-paper/90 p-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-coral/10 text-base">
                      {meta.emoji}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-ink">
                        {meta.label} · {request.table_name ?? "Table"}
                      </p>
                      <p className="text-[0.62rem] text-ink/35">
                        {timeLabel(request.created_at)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() =>
                      void runAction(key, () =>
                        completeServiceRequest(request.id),
                      )
                    }
                    className={buttonClass("secondary", "sm")}
                  >
                    {busyKey === key ? "…" : "Done"}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {sessionGroups.length > 0 && (
        <section className="mt-6 rounded-[1.5rem] border border-ink/10 bg-paper/70 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[0.6rem] font-bold uppercase tracking-[0.16em] text-coral">
                Table bills
              </p>
              <h2 className="mt-0.5 font-display text-xl text-ink">
                Open tables
              </h2>
            </div>
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {sessionGroups.map((group) => (
              <div
                key={group.sessionId}
                className="flex items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-paper/90 p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-ink">
                    {group.tableName}
                  </p>
                  <p className="text-[0.62rem] text-ink/35">
                    {group.orders.length}{" "}
                    {group.orders.length === 1 ? "order" : "orders"} ·{" "}
                    {formatMoney(group.total, venue.currency || "INR")}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void openStaffChat(group.sessionId)}
                    className={buttonClass("secondary", "sm")}
                    title="Open table chat"
                  >
                    💬
                  </button>

                  {group.bill ? (
                    group.bill.public_token_revoked_at ? (
                      <span className="px-1 text-[0.6rem] font-bold uppercase tracking-[0.08em] text-ink/30">
                        Receipt revoked
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setReceiptBill(group.bill)}
                        className={buttonClass("secondary", "sm")}
                      >
                        🧾 Receipt
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => setSettleSessionId(group.sessionId)}
                      className={buttonClass("lime", "sm")}
                    >
                      Settle bill
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-6 flex flex-wrap gap-1 rounded-2xl border border-ink/10 bg-paper/60 p-1 sm:flex-nowrap sm:overflow-x-auto">
        {TABS.map((entry) => (
          <button
            key={entry.key}
            type="button"
            onClick={() => setTab(entry.key)}
            className={cn(
              "flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition",
              tab === entry.key
                ? "bg-forest-deep text-cream shadow-sm"
                : "text-ink/45 hover:bg-white/60 hover:text-ink",
            )}
          >
            {entry.label}
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[0.55rem]",
                tab === entry.key
                  ? "bg-cream/15 text-lime"
                  : "bg-ink/5 text-ink/35",
              )}
            >
              {counts[entry.key]}
            </span>
          </button>
        ))}
      </div>

      {visibleOrders.length === 0 ? (
        <div className="mt-6 rounded-[1.8rem] border border-dashed border-ink/15 bg-paper/50 py-16 text-center">
          <span className="text-4xl">🍽️</span>
          <h2 className="mt-3 font-display text-2xl text-ink/65">
            All caught up.
          </h2>
          <p className="mt-1 text-sm text-ink/40">
            New guest orders will appear here the moment they&apos;re placed.
          </p>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {visibleOrders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              busyKey={busyKey}
              currency={venue.currency || "INR"}
              onStatus={handleStatus}
              onPayment={(orderId, status, method) =>
                void runAction(`${orderId}:payment`, () =>
                  updatePaymentStatus(orderId, status, method),
                )
              }
              onPrint={(orderToPrint) => printKot(orderToPrint)}
            />
          ))}
        </div>
      )}

      {toast && (
        <div
          className={cn(
            "fixed left-1/2 top-4 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-lg",
            toast.tone === "success"
              ? "border-forest/20 bg-forest text-cream"
              : "border-coral/30 bg-coral text-white",
          )}
          role="status"
        >
          {toast.message}
        </div>
      )}

      {settleSessionId && (
        <SettleBillModal
          orders={
            sessionGroups.find((group) => group.sessionId === settleSessionId)
              ?.orders ?? []
          }
          tableName={
            sessionGroups.find((group) => group.sessionId === settleSessionId)
              ?.tableName ?? "Table"
          }
          currency={venue.currency || "INR"}
          onSettle={(input) =>
            void handleSettleBill({
              sessionId: settleSessionId,
              ...input,
            })
          }
          onClose={() => setSettleSessionId(null)}
        />
      )}

      {receiptBill && (
        <ReceiptModal
          bill={receiptBill}
          venueName={venue.name}
          tableName={
            sessionGroups.find(
              (group) => group.sessionId === receiptBill.session_id,
            )?.tableName ?? "Table"
          }
          currency={venue.currency || "INR"}
          guestPhone={
            sessionGroups.find(
              (group) => group.sessionId === receiptBill.session_id,
            )?.customerPhone ?? null
          }
          onClose={() => setReceiptBill(null)}
          onRevoke={() => void handleRevokeReceipt()}
          revoking={revokingReceipt}
        />
      )}

      {platformOpen && (
        <PlatformOrderModal
          categories={platformCategories}
          items={platformItems}
          currency={venue.currency || "INR"}
          onCreated={(orderNo) => {
            setToast({
              message: `Platform order #${orderNo} added.`,
              tone: "success",
            });
            router.refresh();
          }}
          onClose={() => setPlatformOpen(false)}
        />
      )}

      {chatSessionId && (
        <ChatModal
          title={
            sessionGroups.find((group) => group.sessionId === chatSessionId)
              ?.tableName ?? "Table"
          }
          subtitle={`${venue.name} · guest chat`}
          messages={chatMessages}
          senderRole="staff"
          sending={chatSending}
          onSend={handleSendStaffChatMessage}
          onClose={() => setChatSessionId(null)}
        />
      )}

      {printOrder && (
        <div className="print-root">
          <KotTicket order={printOrder} venueName={venue.name} />
        </div>
      )}
    </main>
  );
}
