import type {
  BillingCycle,
  PlanDefinition,
  PlanTier,
} from "@/types/billing";

export const PLAN_LINK_LIMITS: Record<PlanTier, number> = {
  starter: 3,
  restaurant: 3,
  business: 15,
};

export const PLAN_DEFINITIONS: Record<PlanTier, PlanDefinition> = {
  starter: {
    tier: "starter",
    name: "Starter",
    tagline: "For one counter, one card, one clean first impression.",
    monthlyPrice: 59,
    annualPrice: 599,
    monthlyEquivalent: Math.round(599 / 12),
    linkLimit: PLAN_LINK_LIMITS.starter,
    features: [
      "3 dynamic links",
      "Basic tap analytics",
      "Custom slug",
      "Change destinations anytime",
    ],
  },
  restaurant: {
    tier: "restaurant",
    name: "Restaurant",
    tagline: "For table ordering, kitchen flow and bills in one place.",
    monthlyPrice: 299,
    annualPrice: 2499,
    monthlyEquivalent: Math.round(2499 / 12),
    linkLimit: PLAN_LINK_LIMITS.restaurant,
    features: [
      "N table tags → 1 menu",
      "Live orders + kitchen board",
      "UPI, bills and receipts",
      "Staff roles + PINs",
      "Zomato, Swiggy and ONDC orders",
    ],
  },
  business: {
    tier: "business",
    name: "Business",
    tagline: "For teams running campaigns, schedules and multiple taps.",
    monthlyPrice: 999,
    annualPrice: 8999,
    monthlyEquivalent: Math.round(8999 / 12),
    linkLimit: PLAN_LINK_LIMITS.business,
    features: [
      "15 dynamic links",
      "Scheduled and time-based redirects",
      "Campaign fallbacks",
      "Custom domain support",
      "Priority analytics",
    ],
    highlight: true,
  },
};

export const PLAN_LIST = Object.values(PLAN_DEFINITIONS);

export function isPlanTier(value: unknown): value is PlanTier {
  return value === "starter" || value === "restaurant" || value === "business";
}

export function isBillingCycle(value: unknown): value is BillingCycle {
  return value === "monthly" || value === "annual";
}

export function planLinkLimit(tier: PlanTier): number {
  return PLAN_LINK_LIMITS[tier];
}

/** Restaurant/table-menu features are included on Restaurant and Business. */
export function planIncludesVenue(tier: PlanTier | null | undefined): boolean {
  return tier === "restaurant" || tier === "business";
}

export function planPrice(tier: PlanTier, cycle: BillingCycle): number {
  return cycle === "annual"
    ? PLAN_DEFINITIONS[tier].annualPrice
    : PLAN_DEFINITIONS[tier].monthlyPrice;
}

export function planSavingsPercent(tier: PlanTier): number {
  const plan = PLAN_DEFINITIONS[tier];
  const fullYear = plan.monthlyPrice * 12;
  return Math.round(((fullYear - plan.annualPrice) / fullYear) * 100);
}

export function formatInr(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}
