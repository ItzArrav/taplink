import { createHmac, timingSafeEqual } from "node:crypto";
import type {
  AggregatorAdapter,
  AggregatorProvider,
  ParseResult,
} from "./types";
import {
  asRecord,
  baseNormalized,
  minorFrom,
  num,
  str,
} from "./parse";

function allowUnsigned() {
  return (
    process.env.AGGREGATOR_ALLOW_UNSIGNED === "true" ||
    process.env.NODE_ENV !== "production"
  );
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function verifyHmac(
  rawBody: string,
  headers: Headers,
  headerName: string,
  secretName: string,
) {
  const secret = process.env[secretName];
  const provided =
    headers.get(headerName) ??
    headers.get("x-webhook-signature") ??
    headers.get("x-signature");

  if (!secret) return allowUnsigned();
  if (!provided) return false;

  const normalized = provided.replace(/^sha256=/i, "").trim();
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqual(normalized, expected);
}

function commonPayload(payload: Record<string, unknown>, provider: AggregatorProvider): ParseResult {
  const restaurant = asRecord(payload.restaurant) ?? asRecord(payload.store) ?? {};
  const customer = asRecord(payload.customer) ?? asRecord(payload.consumer) ?? {};
  const charges = asRecord(payload.charges) ?? asRecord(payload.bill) ?? {};

  const externalOrderId = str(
    payload.externalOrderId,
    payload.external_order_id,
    payload.orderId,
    payload.order_id,
    payload.orderNo,
    payload.order_no,
    payload.id,
  );
  const venueId = str(
    payload.venueId,
    payload.venue_id,
    payload.restaurantId,
    payload.restaurant_id,
    restaurant.venueId,
    restaurant.venue_id,
    restaurant.id,
    payload.storeId,
    payload.store_id,
  );
  const branchId = str(payload.branchId, payload.branch_id, restaurant.branchId, restaurant.branch_id);

  return baseNormalized({
    provider,
    payload,
    externalOrderId,
    venueId,
    branchId,
    customerName: str(
      payload.customerName,
      payload.customer_name,
      customer.name,
      customer.fullName,
      customer.full_name,
    ),
    customerPhone: str(
      payload.customerPhone,
      payload.customer_phone,
      customer.phone,
      customer.mobile,
      customer.contact,
    ),
    notes: str(payload.notes, payload.instructions, payload.specialInstructions),
    paymentStatus: str(payload.paymentStatus, payload.payment_status, payload.paid ? "paid" : null),
    currency: str(payload.currency, charges.currency) ?? "INR",
    items: payload.items ?? payload.orderItems ?? payload.order_items ?? payload.lineItems,
    taxMinor: minorFrom(
      [payload.taxMinor, payload.tax_minor, payload.taxesMinor, charges.taxMinor, charges.tax_minor],
      [payload.tax, payload.taxes, charges.tax, charges.taxes, charges.gst],
    ),
    packingMinor: minorFrom(
      [payload.packingMinor, payload.packing_minor, charges.packingMinor, charges.packing_minor],
      [payload.packingCharge, payload.packing_charge, charges.packing, charges.packingCharge],
    ),
    discountMinor: minorFrom(
      [payload.discountMinor, payload.discount_minor, charges.discountMinor, charges.discount_minor],
      [payload.discount, charges.discount],
    ),
  });
}

const zomato: AggregatorAdapter = {
  provider: "zomato",
  verifySignature(rawBody, headers) {
    return verifyHmac(
      rawBody,
      headers,
      "x-zomato-signature",
      "ZOMATO_WEBHOOK_SECRET",
    );
  },
  parse(payload) {
    return commonPayload(payload, "zomato");
  },
};

const swiggy: AggregatorAdapter = {
  provider: "swiggy",
  verifySignature(rawBody, headers) {
    return verifyHmac(
      rawBody,
      headers,
      "x-swiggy-signature",
      "SWIGGY_WEBHOOK_SECRET",
    );
  },
  parse(payload) {
    return commonPayload(payload, "swiggy");
  },
};

const ondc: AggregatorAdapter = {
  provider: "ondc",
  verifySignature(rawBody, headers) {
    const token = process.env.ONDC_WEBHOOK_TOKEN;
    if (!token) return allowUnsigned();

    const authorization =
      headers.get("x-ondc-token") ??
      headers.get("authorization") ??
      headers.get("x-ondc-signature");

    if (!authorization) return false;
    const provided = authorization.replace(/^Bearer\s+/i, "").trim();
    return safeEqual(provided, token);
  },
  parse(payload) {
    // ONDC payloads normally wrap the order in message.order.
    const message = asRecord(payload.message) ?? payload;
    const order = asRecord(message.order) ?? message;
    const provider = asRecord(order.provider) ?? {};
    const quote = asRecord(order.quote) ?? {};
    const billing = asRecord(order.billing) ?? {};
    const fulfillment = Array.isArray(order.fulfillments)
      ? (asRecord(order.fulfillments[0]) ?? {})
      : {};
    const customer = asRecord(fulfillment.customer) ?? asRecord(order.customer) ?? {};
    const breakup = Array.isArray(quote.breakup) ? quote.breakup : [];

    let taxMinor = 0;
    let packingMinor = 0;
    let discountMinor = 0;
    for (const entry of breakup) {
      const row = asRecord(entry) ?? {};
      const title = (str(row.title, row.type) ?? "").toLowerCase();
      const amount = minorFrom(
        [row.amountMinor, row.amount_minor],
        [row.amount, row.value],
      );
      if (title.includes("tax") || title.includes("gst")) taxMinor += amount;
      else if (title.includes("packing") || title.includes("delivery")) packingMinor += amount;
      else if (title.includes("discount")) discountMinor += amount;
    }

    const merged = {
      ...order,
      externalOrderId: str(order.id, order.order_id),
      venueId: str(
        order.venueId,
        order.venue_id,
        provider.venueId,
        provider.venue_id,
        provider.id,
        payload.venueId,
      ),
      branchId: str(order.branchId, order.branch_id, provider.branchId),
      customerName: str(
        customer.name,
        asRecord(customer.person)?.name,
        billing.name,
      ),
      customerPhone: str(customer.phone, billing.phone),
      items: order.items ?? quote.items,
    };

    const result = commonPayload(merged, "ondc");
    if (result.ok) {
      result.order.taxMinor = taxMinor || result.order.taxMinor;
      result.order.packingMinor = packingMinor || result.order.packingMinor;
      result.order.discountMinor = discountMinor || result.order.discountMinor;
    }
    return result;
  },
};

export const ADAPTERS: Record<AggregatorProvider, AggregatorAdapter> = {
  zomato,
  swiggy,
  ondc,
};

export function getAdapter(provider: string): AggregatorAdapter | null {
  if (provider === "zomato" || provider === "swiggy" || provider === "ondc") {
    return ADAPTERS[provider];
  }
  return null;
}

export function samplePayload(provider: AggregatorProvider, venueId: string) {
  const base = {
    externalOrderId: `SIM-${Date.now()}`,
    venueId,
    customerName: "Simulated Guest",
    customerPhone: "9876543210",
    currency: "INR",
    paymentStatus: "paid",
    items: [
      {
        name: "Classic Veg Burger",
        quantity: 2,
        priceMinor: 18000,
      },
      {
        name: "Fresh Lime Soda",
        quantity: 1,
        priceMinor: 9000,
      },
    ],
    taxMinor: 2250,
    packingMinor: 1500,
    discountMinor: 1000,
  };

  if (provider === "ondc") {
    return {
      context: { action: "confirm" },
      message: {
        order: {
          id: base.externalOrderId,
          provider: { id: venueId },
          billing: { name: base.customerName, phone: base.customerPhone },
          items: base.items,
          quote: {
            breakup: [
              { title: "Tax", amount: base.taxMinor / 100 },
              { title: "Packing", amount: base.packingMinor / 100 },
              { title: "Discount", amount: base.discountMinor / 100 },
            ],
          },
        },
      },
    };
  }

  return base;
}

// Keep numeric helper available to adapter consumers without re-exporting
// internal parsing details from the public index.
export { num };
