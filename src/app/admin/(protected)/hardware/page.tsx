import type { Metadata } from "next";
import { requireProfile } from "@/lib/auth";
import { listHardwareOrders } from "@/lib/hardware";
import { formatInr } from "@/lib/billing/plans";
import { formatDate } from "@/lib/format";
import { updateHardwareStatus } from "./actions";

export const metadata: Metadata = {
  title: "Hardware orders",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const STATUSES = ["new", "confirmed", "shipped", "delivered", "cancelled"];

export default async function AdminHardwarePage() {
  await requireProfile();
  const orders = await listHardwareOrders();
  const totalValue = orders.reduce((sum, order) => sum + order.total, 0);

  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[0.66rem] font-bold uppercase tracking-[0.18em] text-coral">
            Hardware
          </p>
          <h1 className="mt-1 font-display text-4xl text-ink">Orders</h1>
          <p className="mt-1 text-sm text-ink/50">
            {orders.length} orders · {formatInr(totalValue)} booked
          </p>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="mt-8 rounded-[1.5rem] border border-ink/10 bg-paper/70 p-8 text-center text-sm text-ink/50">
          No hardware orders yet. They will appear here as soon as a shop order
          is placed.
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-[1.4rem] border border-ink/10 bg-paper/70 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-ink">
                    #{order.orderNo} · {order.customerName}
                    {order.company ? ` · ${order.company}` : ""}
                    <span
                      className={
                        order.paymentStatus === "paid"
                          ? "ml-2 rounded-full bg-forest/10 px-2 py-0.5 text-[0.58rem] font-bold uppercase tracking-[0.06em] text-forest"
                          : "ml-2 rounded-full bg-coral/10 px-2 py-0.5 text-[0.58rem] font-bold uppercase tracking-[0.06em] text-coral-deep"
                      }
                    >
                      {order.paymentStatus}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-ink/50">
                    {order.email} · {order.phone} · {formatDate(order.createdAt)}
                  </p>
                  <p className="mt-1 max-w-xl text-xs leading-relaxed text-ink/40">
                    {order.address}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-xl text-ink">
                    {formatInr(order.total)}
                  </p>
                  <form action={updateHardwareStatus} className="mt-2 flex items-center gap-2">
                    <input type="hidden" name="orderId" value={order.id} />
                    <select
                      name="status"
                      defaultValue={order.status}
                      className="rounded-full border border-ink/15 bg-ink/5 px-3 py-1.5 text-xs text-ink outline-none"
                      aria-label={`Status for order ${order.orderNo}`}
                    >
                      {STATUSES.map((status) => (
                        <option key={status} value={status} className="text-ink">
                          {status}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-semibold text-ink/60 transition hover:bg-ink/5 hover:text-ink"
                    >
                      Update
                    </button>
                  </form>
                </div>
              </div>

              <ul className="mt-3 flex flex-wrap gap-2">
                {order.items.map((item, index) => (
                  <li
                    key={`${order.id}-${index}`}
                    className="rounded-full bg-ink/5 px-2.5 py-1 text-[0.65rem] text-ink/60"
                  >
                    {item.name} × {item.quantity} · {formatInr(item.lineTotal)}
                  </li>
                ))}
              </ul>

              {order.notes && (
                <p className="mt-2 text-xs italic text-ink/40">
                  “{order.notes}”
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
