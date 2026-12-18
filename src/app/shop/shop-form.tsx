"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertIcon,
  CheckCircleIcon,
  PlusIcon,
  NfcIcon,
} from "@/components/icons";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  buttonClass,
  hintClass,
  inputClass,
  labelClass,
} from "@/components/ui/styles";
import { formatInr } from "@/lib/billing/plans";
import type { HardwareProductRow } from "@/lib/hardware";
import { placeHardwareOrder, type ShopState } from "@/app/shop/actions";
import { HardwarePayButton } from "./pay-button";

const initialState: ShopState = { status: "idle" };

export function ShopForm({
  products,
  paymentConfigured,
}: {
  products: HardwareProductRow[];
  paymentConfigured: boolean;
}) {
  const [state, formAction] = useActionState(placeHardwareOrder, initialState);
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  const lines = useMemo(
    () =>
      products
        .map((product) => ({
          product,
          quantity: quantities[product.id] ?? 0,
        }))
        .filter((line) => line.quantity > 0),
    [products, quantities],
  );

  const total = lines.reduce(
    (sum, line) => sum + line.product.price * line.quantity,
    0,
  );

  const items = lines.map((line) => ({
    productId: line.product.id,
    quantity: line.quantity,
  }));

  function setQuantity(productId: string, next: number) {
    setQuantities((current) => ({
      ...current,
      [productId]: Math.max(0, Math.min(999, next)),
    }));
  }

  if (state.status === "success") {
    return (
      <div className="rounded-xl border border-forest/20 bg-paper p-6 text-center shadow-sm sm:p-8">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-forest/10 text-forest">
          <CheckCircleIcon className="h-7 w-7" />
        </span>
        <h2 className="mt-4 text-3xl text-ink">
          Order #{state.orderNo} received.
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink/55">
          Total {formatInr(state.total)}. We&apos;ll confirm stock, shipping and
          payment over email or WhatsApp before dispatch.
        </p>
        <div className="mt-4">
          <HardwarePayButton
            orderNo={state.orderNo}
            total={state.total}
            configured={paymentConfigured}
          />
        </div>
        <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
          <Link href="/shop" className={buttonClass("secondary", "md")}>
            Place another order
          </Link>
          <Link href="/" className={buttonClass("primary", "md")}>
            Back to TapLink
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
      <div className="grid gap-3 sm:grid-cols-2">
        {products.map((product) => {
          const quantity = quantities[product.id] ?? 0;
          return (
            <div
              key={product.id}
              className="flex flex-col rounded-lg border border-ink/10 bg-paper p-4"
            >
              <div className="relative aspect-[4/3] overflow-hidden rounded-lg border border-ink/10 bg-mist text-ink/25">
                {product.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition duration-500 hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <NfcIcon className="h-8 w-8" />
                  </div>
                )}
              </div>
              <h3 className="mt-3 text-sm font-semibold text-ink">
                {product.name}
              </h3>
              {product.description && (
                <p className="mt-1 text-xs leading-relaxed text-ink/45">
                  {product.description}
                </p>
              )}
              <div className="mt-3 flex items-end justify-between">
                <p className=" text-2xl text-ink">
                  {formatInr(product.price)}
                  <span className="ml-1 text-[0.72rem] font-sans font-semibold text-ink/35">
                    /{product.unit}
                  </span>
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <div className="inline-flex items-center rounded-md border border-ink/15">
                  <button
                    type="button"
                    onClick={() => setQuantity(product.id, quantity - 1)}
                    disabled={quantity <= 0}
                    aria-label={`Remove one ${product.name}`}
                    className="grid h-10 w-10 place-items-center rounded-md text-lg text-ink/50 disabled:opacity-30"
                  >
                    −
                  </button>
                  <span className="min-w-8 text-center text-sm font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity(product.id, quantity + 1)}
                    aria-label={`Add one ${product.name}`}
                    className="grid h-10 w-10 place-items-center rounded-md text-ink/60 hover:bg-ink/5"
                  >
                    <PlusIcon className="h-4 w-4" />
                  </button>
                </div>
                <span className="text-xs font-semibold text-ink/40">
                  {quantity > 0
                    ? formatInr(product.price * quantity)
                    : "Add"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <form
        action={formAction}
        className="rounded-xl border border-ink/10 bg-paper p-5 shadow-sm sm:p-6"
      >
        <input type="hidden" name="items" value={JSON.stringify(items)} />

        <div className="flex items-baseline justify-between">
          <div>
            <p className="text-[0.64rem] font-semibold text-coral">
              Order
            </p>
            <h2 className="mt-1 text-3xl text-ink">
              Ship it to you.
            </h2>
          </div>
          <p className="text-right">
            <span className="block text-[0.7rem] font-semibold text-ink/35">
              Total
            </span>
            <span className=" text-2xl tabular-nums text-ink">
              {formatInr(total)}
            </span>
          </p>
        </div>

        {state.status === "error" && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-coral/20 bg-coral/[0.06] px-4 py-3 text-sm text-coral-deep">
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-relaxed">{state.message}</p>
          </div>
        )}

        <div className="mt-4 space-y-3">
          <div>
            <label htmlFor="customerName" className={labelClass}>
              Your name
            </label>
            <input
              id="customerName"
              name="customerName"
              className={inputClass}
              autoComplete="name"
              maxLength={80}
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="email" className={labelClass}>
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                className={inputClass}
                autoComplete="email"
                maxLength={254}
                required
              />
            </div>
            <div>
              <label htmlFor="phone" className={labelClass}>
                Phone
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                className={inputClass}
                autoComplete="tel"
                maxLength={20}
                required
              />
            </div>
          </div>
          <div>
            <label htmlFor="company" className={labelClass}>
              Business / reseller{" "}
              <span className="normal-case tracking-normal text-ink/30">
                (optional)
              </span>
            </label>
            <input
              id="company"
              name="company"
              className={inputClass}
              autoComplete="organization"
              maxLength={120}
            />
          </div>
          <div>
            <label htmlFor="address" className={labelClass}>
              Shipping address
            </label>
            <textarea
              id="address"
              name="address"
              className={inputClass}
              rows={3}
              maxLength={500}
              autoComplete="street-address"
              required
            />
          </div>
          <div>
            <label htmlFor="notes" className={labelClass}>
              Notes{" "}
              <span className="normal-case tracking-normal text-ink/30">
                (optional)
              </span>
            </label>
            <textarea
              id="notes"
              name="notes"
              className={inputClass}
              rows={2}
              maxLength={500}
              placeholder="Bulk quantities, delivery deadline, invoice details…"
            />
          </div>
        </div>

        <SubmitButton
          variant="primary"
          size="lg"
          pendingLabel="Placing order…"
          className="mt-5 w-full"
        >
          Place order · {formatInr(total)}
        </SubmitButton>
        <p className={hintClass}>
          No online payment here yet: we confirm stock, shipping and payment
          before dispatch. Bulk and reseller pricing is available on request.
        </p>
      </form>
    </div>
  );
}
