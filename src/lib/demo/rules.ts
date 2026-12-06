import type { DemoConfig } from "@/types/demo";
import { isSafeHttpUrl } from "@/lib/urls";

export type DestinationReason =
  | "review"
  | "time_window"
  | "campaign"
  | "campaign_fallback"
  | "default";

export type ResolvedDestination = {
  url: string;
  label: string;
  reason: DestinationReason;
};

function timeToMinutes(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function minutesInTimeZone(at: Date, timeZone: string): number {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(at);
    const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
    const minute = Number(
      parts.find((part) => part.type === "minute")?.value ?? 0,
    );
    return (hour % 24) * 60 + minute;
  } catch {
    // Invalid timezone should never take the redirect down.
    return at.getHours() * 60 + at.getMinutes();
  }
}

export function formatMinutes(value: number): string {
  const normalized = ((value % 1440) + 1440) % 1440;
  return `${String(Math.floor(normalized / 60)).padStart(2, "0")}:${String(
    normalized % 60,
  ).padStart(2, "0")}`;
}

export function resolveDemoDestination(
  config: DemoConfig,
  at: Date = new Date(),
  minutesOverride?: number,
): ResolvedDestination {
  const fallback = {
    url: isSafeHttpUrl(config.fallbackUrl)
      ? config.fallbackUrl
      : config.targetUrl,
    label: "Default destination",
    reason: "default" as const,
  };

  if (config.review.enabled && isSafeHttpUrl(config.review.url)) {
    return {
      url: config.review.url,
      label: "Post-bill Google review",
      reason: "review",
    };
  }

  if (config.ruleMode === "time") {
    const now =
      typeof minutesOverride === "number"
        ? minutesOverride
        : minutesInTimeZone(at, config.timezone);

    for (const window of config.timeWindows) {
      const start = timeToMinutes(window.start);
      const end = timeToMinutes(window.end);
      if (start === null || end === null) continue;

      const matches =
        start <= end
          ? now >= start && now < end
          : now >= start || now < end;

      if (matches && isSafeHttpUrl(window.url)) {
        return {
          url: window.url,
          label: window.label,
          reason: "time_window",
        };
      }
    }

    return {
      ...fallback,
      label: "Outside scheduled hours",
      reason: "campaign_fallback",
    };
  }

  if (config.ruleMode === "campaign") {
    const endsAt = config.campaign.endsAt
      ? new Date(config.campaign.endsAt).getTime()
      : Number.POSITIVE_INFINITY;
    const isLive =
      config.campaign.live &&
      Number.isFinite(endsAt) &&
      endsAt > at.getTime() &&
      isSafeHttpUrl(config.campaign.url);

    if (isLive) {
      return {
        url: config.campaign.url,
        label: "Live weekend campaign",
        reason: "campaign",
      };
    }

    return {
      url: isSafeHttpUrl(config.campaign.fallbackUrl)
        ? config.campaign.fallbackUrl
        : fallback.url,
      label: "Campaign ended · main catalogue",
      reason: "campaign_fallback",
    };
  }

  return {
    url: isSafeHttpUrl(config.targetUrl) ? config.targetUrl : fallback.url,
    label: "Primary destination",
    reason: "default",
  };
}

export type DestinationKind =
  | "whatsapp"
  | "instagram"
  | "review"
  | "menu"
  | "link";

export function destinationKind(url: string): DestinationKind {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (host === "wa.me" || host.endsWith("whatsapp.com")) return "whatsapp";
    if (host.endsWith("instagram.com")) return "instagram";
    if (
      host.includes("google.") &&
      (parsed.pathname.includes("review") || parsed.searchParams.has("placeid"))
    ) {
      return "review";
    }
    if (
      parsed.pathname.toLowerCase().includes("menu") ||
      parsed.pathname.toLowerCase().endsWith(".pdf")
    ) {
      return "menu";
    }
    return "link";
  } catch {
    return "link";
  }
}

export function destinationHost(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname.replace(/^www\./, "")}${parsed.pathname === "/" ? "" : parsed.pathname}`;
  } catch {
    return url;
  }
}
