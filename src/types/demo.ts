export const DEMO_PRESET_IDS = ["cafe", "clinic", "retail"] as const;
export const DEMO_RULE_MODES = ["time", "campaign", "static"] as const;

export type DemoPresetId = (typeof DEMO_PRESET_IDS)[number];
export type DemoRuleMode = (typeof DEMO_RULE_MODES)[number];

export type DemoTimeWindow = {
  id: string;
  label: string;
  start: string;
  end: string;
  url: string;
};

export type DemoCampaign = {
  live: boolean;
  url: string;
  fallbackUrl: string;
  endsAt: string | null;
};

export type DemoReview = {
  enabled: boolean;
  url: string;
};

export type DemoConfig = {
  version: 1;
  preset: DemoPresetId;
  businessName: string;
  slug: string;
  targetUrl: string;
  ruleMode: DemoRuleMode;
  fallbackUrl: string;
  timezone: string;
  timeWindows: DemoTimeWindow[];
  campaign: DemoCampaign;
  review: DemoReview;
  updatedAt: string;
};

export type DemoQuickLink = {
  id: string;
  label: string;
  kind: "whatsapp" | "instagram" | "review" | "menu" | "link";
  url: string;
};

export type DemoPreset = {
  id: DemoPresetId;
  name: string;
  category: string;
  audience: string;
  tagline: string;
  accent: string;
  config: DemoConfig;
  quickLinks: DemoQuickLink[];
};
