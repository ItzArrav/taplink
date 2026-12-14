export const PLAN_TIERS = ["starter", "restaurant", "business"] as const;
export const BILLING_CYCLES = ["monthly", "annual"] as const;
export const SUBSCRIPTION_STATUSES = [
  "trialing",
  "active",
  "past_due",
  "paused",
  "cancelled",
] as const;

export type PlanTier = (typeof PLAN_TIERS)[number];
export type BillingCycle = (typeof BILLING_CYCLES)[number];
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export type PlanDefinition = {
  tier: PlanTier;
  name: string;
  tagline: string;
  monthlyPrice: number;
  annualPrice: number;
  monthlyEquivalent: number;
  linkLimit: number;
  features: string[];
  highlight?: boolean;
};

export type SubscriptionRow = {
  id: string;
  workspace_id: string;
  plan_tier: PlanTier;
  billing_cycle: BillingCycle;
  razorpay_subscription_id: string | null;
  razorpay_customer_id: string | null;
  status: SubscriptionStatus;
  link_limit: number;
  current_period_end: string | null;
};

export type WorkspaceRow = {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  created_at: string;
};

export type LinkRow = {
  id: string;
  workspace_id: string;
  slug: string;
  label: string | null;
  default_url: string;
  rules: unknown;
  is_active: boolean;
  tap_count: number;
  last_tap_at: string | null;
  created_at: string;
};

export type BillingSnapshot = {
  workspace: WorkspaceRow;
  subscription: SubscriptionRow | null;
  links: LinkRow[];
};
