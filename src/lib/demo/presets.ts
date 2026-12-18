import type { DemoConfig, DemoPreset, DemoPresetId } from "@/types/demo";

const TIMEZONE = "Asia/Kolkata";
const CAMPAIGN_END = "2030-01-31T23:59:59+05:30";

const cafeConfig: DemoConfig = {
  version: 1,
  preset: "cafe",
  businessName: "Brew & Bite Cafe",
  slug: "brew-bite-demo",
  targetUrl: "https://brewandbite.example.com/menu",
  ruleMode: "time",
  fallbackUrl: "https://brewandbite.example.com/menu",
  timezone: TIMEZONE,
  timeWindows: [
    {
      id: "breakfast",
      label: "Breakfast menu",
      start: "08:00",
      end: "12:00",
      url: "https://brewandbite.example.com/breakfast",
    },
    {
      id: "all-day",
      label: "All-day menu",
      start: "12:00",
      end: "23:00",
      url: "https://brewandbite.example.com/menu",
    },
  ],
  campaign: {
    live: false,
    url: "https://brewandbite.example.com/weekend-special",
    fallbackUrl: "https://brewandbite.example.com/menu",
    endsAt: null,
  },
  review: {
    enabled: false,
    url: "https://search.google.com/local/writereview?placeid=ChIJbrewandbitecafe",
  },
  updatedAt: new Date().toISOString(),
};

const clinicConfig: DemoConfig = {
  version: 1,
  preset: "clinic",
  businessName: "Aura Dental & Skin Clinic",
  slug: "aura-clinic-demo",
  targetUrl:
    "https://wa.me/919876543210?text=Hi%20Aura%2C%20I%27d%20like%20to%20book%20an%20appointment.",
  ruleMode: "static",
  fallbackUrl: "https://auradental.example.com/",
  timezone: TIMEZONE,
  timeWindows: [],
  campaign: {
    live: false,
    url: "https://auradental.example.com/offer",
    fallbackUrl: "https://auradental.example.com/",
    endsAt: null,
  },
  review: {
    enabled: false,
    url: "https://search.google.com/local/writereview?placeid=ChIJauradentalclinic",
  },
  updatedAt: new Date().toISOString(),
};

const retailConfig: DemoConfig = {
  version: 1,
  preset: "retail",
  businessName: "Urban Thread Store",
  slug: "urban-thread-demo",
  targetUrl: "https://urbanthread.example.com/weekend-sale",
  ruleMode: "campaign",
  fallbackUrl: "https://urbanthread.example.com/catalog",
  timezone: TIMEZONE,
  timeWindows: [],
  campaign: {
    live: true,
    url: "https://urbanthread.example.com/weekend-sale",
    fallbackUrl: "https://urbanthread.example.com/catalog",
    endsAt: CAMPAIGN_END,
  },
  review: {
    enabled: false,
    url: "https://search.google.com/local/writereview?placeid=ChIJurbanthreadstore",
  },
  updatedAt: new Date().toISOString(),
};

export const DEMO_PRESETS: Record<DemoPresetId, DemoPreset> = {
  cafe: {
    id: "cafe",
    name: "Cafe & Restaurant",
    category: "Hospitality",
    audience: "Cafes, restaurants, bakeries",
    tagline: "The right menu at the right hour — and a review ask after the bill.",
    accent: "bg-coral/10 text-coral",
    config: cafeConfig,
    quickLinks: [
      {
        id: "breakfast",
        label: "Breakfast menu",
        kind: "menu",
        url: cafeConfig.timeWindows[0].url,
      },
      {
        id: "all-day",
        label: "All-day menu",
        kind: "menu",
        url: cafeConfig.timeWindows[1].url,
      },
      {
        id: "review",
        label: "Google review",
        kind: "review",
        url: cafeConfig.review.url,
      },
    ],
  },
  clinic: {
    id: "clinic",
    name: "Salon, Clinic & Studio",
    category: "Services",
    audience: "Clinics, salons, studios",
    tagline: "A reception tap that opens WhatsApp with the booking request ready.",
    accent: "bg-forest/10 text-forest",
    config: clinicConfig,
    quickLinks: [
      {
        id: "whatsapp",
        label: "WhatsApp booking",
        kind: "whatsapp",
        url: clinicConfig.targetUrl,
      },
      {
        id: "review",
        label: "Google reviews",
        kind: "review",
        url: clinicConfig.review.url,
      },
      {
        id: "instagram",
        label: "Instagram portfolio",
        kind: "instagram",
        url: "https://instagram.com/auraclinic",
      },
    ],
  },
  retail: {
    id: "retail",
    name: "Retail & Pop-Up Store",
    category: "Retail",
    audience: "Boutiques, pop-ups, D2C stores",
    tagline: "A campaign link that falls back to the catalogue when the sale ends.",
    accent: "bg-forest-deep/10 text-forest-deep",
    config: retailConfig,
    quickLinks: [
      {
        id: "sale",
        label: "Weekend sale",
        kind: "link",
        url: retailConfig.campaign.url,
      },
      {
        id: "catalog",
        label: "Main catalogue",
        kind: "link",
        url: retailConfig.campaign.fallbackUrl,
      },
    ],
  },
};

export const DEMO_PRESET_LIST = Object.values(DEMO_PRESETS);

export function getDemoPreset(id: DemoPresetId): DemoPreset {
  return DEMO_PRESETS[id];
}

/** A fresh, mutation-safe preset config for client state. */
export function createDemoConfig(id: DemoPresetId): DemoConfig {
  return {
    ...structuredClone(DEMO_PRESETS[id].config),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Public demo links used on the landing page and in the playground. They
 * resolve to the live demo page even though no customer link exists in the
 * database for them yet.
 */
export const DEMO_SLUG_PRESETS: Record<string, DemoPresetId> = {
  "brew-bite-demo": "cafe",
  "aura-clinic-demo": "clinic",
  "urban-thread-demo": "retail",
};

export const DEMO_CARD_PRESETS: Record<string, DemoPresetId> = {
  lumen: "cafe",
};

export function isDemoPresetId(value: unknown): value is DemoPresetId {
  return value === "cafe" || value === "clinic" || value === "retail";
}

export function demoPresetForSlug(slug: string): DemoPresetId | null {
  return DEMO_SLUG_PRESETS[slug.trim().toLowerCase()] ?? null;
}

export function demoPresetForCardCode(code: string): DemoPresetId | null {
  return DEMO_CARD_PRESETS[code.trim().toLowerCase()] ?? null;
}
