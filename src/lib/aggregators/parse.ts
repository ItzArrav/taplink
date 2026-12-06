import type {
  AggregatorOrderLine,
  NormalizedAggregatorOrder,
  ParseResult,
} from "./types";

type Json = Record<string, unknown>;

export function asRecord(value: unknown): Json | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Json;
}

export function str(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return null;
}

export function num(...values: unknown[]): number | null {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim()) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

/** Minor units (paise) are integers. Major units are multiplied by 100. */
export function minorFrom(
  minorValues: unknown[],
  majorValues: unknown[],
): number {
  const minor = num(...minorValues);
  if (minor !== null) return Math.max(0, Math.round(minor));
  const major = num(...majorValues);
  if (major !== null) return Math.max(0, Math.round(major * 100));
  return 0;
}

export function parseLine(value: unknown, index: number): AggregatorOrderLine {
  const item = asRecord(value) ?? {};
  const quantity = Math.max(1, Math.min(999, Math.round(num(item.quantity, item.qty) ?? 1)));
  return {
    menuItemId: str(item.menuItemId, item.menu_item_id, item.taplinkItemId),
    externalItemId: str(item.itemId, item.item_id, item.sku, item.id),
    name: str(item.name, item.itemName, item.item_name, item.title) ?? `Item ${index + 1}`,
    quantity,
    unitPriceMinor: minorFrom(
      [item.priceMinor, item.price_minor, item.unitPriceMinor, item.unit_price_minor, item.amountMinor],
      [item.unitPrice, item.unit_price, item.price, item.amount],
    ),
    notes: str(item.notes, item.specialInstructions, item.special_instructions),
  };
}

export function baseNormalized(input: {
  provider: NormalizedAggregatorOrder["provider"];
  payload: Json;
  externalOrderId: string | null;
  venueId: string | null;
  branchId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  notes: string | null;
  paymentStatus: string | null;
  currency: string | null;
  items: unknown;
  taxMinor: number;
  packingMinor: number;
  discountMinor: number;
}): ParseResult {
  if (!input.externalOrderId) {
    return { ok: false, error: "missing_external_order_id" };
  }
  if (!input.venueId) {
    return { ok: false, error: "missing_venue_id" };
  }
  const rawItems = Array.isArray(input.items) ? input.items : [];
  if (rawItems.length === 0) {
    return { ok: false, error: "missing_items" };
  }

  return {
    ok: true,
    order: {
      provider: input.provider,
      externalOrderId: input.externalOrderId,
      venueId: input.venueId,
      branchId: input.branchId,
      customerName: input.customerName ?? "Platform guest",
      customerPhone: input.customerPhone,
      notes: input.notes,
      paymentStatus: input.paymentStatus === "paid" ? "paid" : "unpaid",
      currency: input.currency ?? "INR",
      lines: rawItems.map(parseLine),
      taxMinor: input.taxMinor,
      packingMinor: input.packingMinor,
      discountMinor: input.discountMinor,
      raw: input.payload,
    },
  };
}
