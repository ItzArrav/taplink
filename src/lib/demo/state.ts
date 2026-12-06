import {
  createDemoConfig,
  DEMO_PRESETS,
} from "@/lib/demo/presets";
import { parseDemoConfig, parseDemoConfigJson } from "@/lib/demo/schema";
import { DEMO_PRESET_IDS, DEMO_RULE_MODES } from "@/types/demo";
import type {
  DemoConfig,
  DemoPresetId,
  DemoRuleMode,
} from "@/types/demo";
import { isSafeHttpUrl } from "@/lib/urls";

export const DEMO_STORAGE_KEY = "taplink:demo-config:v1";
export const DEMO_QUERY_PREFIX = "demo";

export function saveDemoConfig(config: DemoConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Storage can be unavailable in private modes. Query params still work.
  }
}

export function loadDemoConfig(): DemoConfig | null {
  if (typeof window === "undefined") return null;
  try {
    return parseDemoConfigJson(window.localStorage.getItem(DEMO_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function clearDemoConfig(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DEMO_STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
}

export function serializeDemoConfigToQuery(config: DemoConfig): URLSearchParams {
  const params = new URLSearchParams();
  params.set("preset", config.preset);
  params.set("target", config.targetUrl);
  params.set("rule", config.ruleMode);
  params.set("review", config.review.enabled ? "1" : "0");
  params.set("name", config.businessName);
  params.set("slug", config.slug);
  return params;
}

export function demoConfigFromQuery(
  input: URLSearchParams | Record<string, string | string[] | undefined>,
): DemoConfig | null {
  const get = (key: string): string | null => {
    if (input instanceof URLSearchParams) return input.get(key);
    const value = input[key];
    return typeof value === "string" ? value : null;
  };

  const presetValue = get("preset");
  if (
    !presetValue ||
    !DEMO_PRESET_IDS.includes(presetValue as DemoPresetId)
  ) {
    return null;
  }

  const config = createDemoConfig(presetValue as DemoPresetId);
  const target = get("target");
  const rule = get("rule");
  const review = get("review");
  const name = get("name");
  const slug = get("slug");

  if (target && isSafeHttpUrl(target)) {
    config.targetUrl = target;
    if (config.ruleMode === "campaign") {
      config.campaign.url = target;
    }
    if (config.ruleMode === "time" && config.timeWindows[0]) {
      config.timeWindows[0] = {
        ...config.timeWindows[0],
        url: target,
      };
    }
  }

  if (rule && DEMO_RULE_MODES.includes(rule as DemoRuleMode)) {
    config.ruleMode = rule as DemoRuleMode;
  }

  if (review === "1") config.review.enabled = true;
  if (review === "0") config.review.enabled = false;

  if (name) config.businessName = name.slice(0, 80);
  if (slug) config.slug = slug.slice(0, 48).toLowerCase();

  return parseDemoConfig(config) ?? null;
}

/** Persist the full config and build the Auth → Checkout hand-off URL. */
export function buildDemoCheckoutHref(
  config: DemoConfig,
  isAuthenticated: boolean,
): string {
  saveDemoConfig(config);
  const params = serializeDemoConfigToQuery(config);
  const next = `/dashboard?checkout=1&${params.toString()}`;
  return isAuthenticated
    ? next
    : `/login?next=${encodeURIComponent(next)}`;
}

export function presetQuickLink(
  config: DemoConfig,
  id: string,
): string | null {
  const preset = DEMO_PRESETS[config.preset];
  return preset.quickLinks.find((link) => link.id === id)?.url ?? null;
}
