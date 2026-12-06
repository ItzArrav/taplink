import { z } from "zod";
import { DEMO_PRESET_IDS, DEMO_RULE_MODES } from "@/types/demo";
import type { DemoConfig } from "@/types/demo";
import { isSafeHttpUrl } from "@/lib/urls";

const httpUrlSchema = z
  .string()
  .trim()
  .min(1, "Enter a destination URL.")
  .max(2048, "That URL is too long.")
  .refine(isSafeHttpUrl, "Use a valid http(s) URL.");

const timeOfDaySchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a 24-hour time such as 08:00.");

export const demoSchemaVersion = 1 as const;

export const demoTimeWindowSchema = z.object({
  id: z.string().trim().min(1).max(48),
  label: z.string().trim().min(1).max(80),
  start: timeOfDaySchema,
  end: timeOfDaySchema,
  url: httpUrlSchema,
});

export const demoCampaignSchema = z.object({
  live: z.boolean(),
  url: httpUrlSchema,
  fallbackUrl: httpUrlSchema,
  endsAt: z.string().datetime({ offset: true }).nullable(),
});

export const demoReviewSchema = z.object({
  enabled: z.boolean(),
  url: httpUrlSchema,
});

export const demoConfigSchema = z.object({
  version: z.literal(demoSchemaVersion),
  preset: z.enum(DEMO_PRESET_IDS),
  businessName: z.string().trim().min(1).max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Use at least 3 characters.")
    .max(48, "Keep the slug under 48 characters.")
    .regex(/^[a-z0-9][a-z0-9-]*$/, "Use lowercase letters, numbers and dashes."),
  targetUrl: httpUrlSchema,
  ruleMode: z.enum(DEMO_RULE_MODES),
  fallbackUrl: httpUrlSchema,
  timezone: z.string().trim().min(1).max(64),
  timeWindows: z.array(demoTimeWindowSchema).max(8),
  campaign: demoCampaignSchema,
  review: demoReviewSchema,
  updatedAt: z.string().trim().min(1).max(40),
});

export type DemoConfigInput = z.input<typeof demoConfigSchema>;

export function parseDemoConfig(value: unknown): DemoConfig | null {
  const parsed = demoConfigSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function parseDemoConfigJson(value: string | null): DemoConfig | null {
  if (!value) return null;
  try {
    return parseDemoConfig(JSON.parse(value));
  } catch {
    return null;
  }
}
