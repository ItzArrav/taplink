export const AGGREGATOR_PROVIDERS = ["zomato", "swiggy", "ondc"] as const;
export type AggregatorProvider = (typeof AGGREGATOR_PROVIDERS)[number];

export type AggregatorOrderLine = {
  menuItemId: string | null;
  externalItemId: string | null;
  name: string;
  quantity: number;
  unitPriceMinor: number;
  notes: string | null;
};

export type NormalizedAggregatorOrder = {
  provider: AggregatorProvider;
  externalOrderId: string;
  venueId: string;
  branchId: string | null;
  customerName: string;
  customerPhone: string | null;
  notes: string | null;
  paymentStatus: "unpaid" | "paid";
  currency: string;
  lines: AggregatorOrderLine[];
  taxMinor: number;
  packingMinor: number;
  discountMinor: number;
  raw: Record<string, unknown>;
};

export type ParseResult =
  | { ok: true; order: NormalizedAggregatorOrder }
  | { ok: false; error: string };

export type AggregatorStatus =
  | "accepted"
  | "preparing"
  | "ready"
  | "rejected";

export type CallbackPayload = {
  provider: AggregatorProvider;
  externalOrderId: string;
  orderId: string;
  orderNo: number;
  status: AggregatorStatus;
  venueId: string;
  branchId: string | null;
  updatedAt: string;
};

export interface AggregatorAdapter {
  provider: AggregatorProvider;
  verifySignature(rawBody: string, headers: Headers): boolean;
  parse(payload: Record<string, unknown>): ParseResult;
}
