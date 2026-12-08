"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRightIcon,
  CheckIcon,
  GoogleIcon,
  InstagramIcon,
  LinkIcon,
  MenuIcon,
  NfcIcon,
  QrCodeIcon,
  WhatsAppIcon,
} from "@/components/icons";
import { buttonClass, inputClass } from "@/components/ui/styles";
import {
  createDemoConfig,
  DEMO_PRESET_LIST,
} from "@/lib/demo/presets";
import {
  destinationHost,
  destinationKind,
  resolveDemoDestination,
} from "@/lib/demo/rules";
import { demoConfigSchema } from "@/lib/demo/schema";
import { buildDemoCheckoutHref } from "@/lib/demo/state";
import { cn } from "@/lib/cn";
import { isSafeHttpUrl } from "@/lib/urls";
import type {
  DemoConfig,
  DemoPresetId,
  DemoRuleMode,
} from "@/types/demo";

type TimePreview = "auto" | "breakfast" | "lunch" | "late";

const TIME_PREVIEWS: Array<{
  id: TimePreview;
  label: string;
  minutes?: number;
}> = [
  { id: "auto", label: "Now" },
  { id: "breakfast", label: "08:30", minutes: 8 * 60 + 30 },
  { id: "lunch", label: "14:00", minutes: 14 * 60 },
  { id: "late", label: "23:30", minutes: 23 * 60 + 30 },
];

const RULE_LABELS: Record<DemoRuleMode, string> = {
  time: "Time-based",
  campaign: "Campaign",
  static: "Always-on",
};

function sanitizeSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function relativeTapLabel(lastTapAt: number | null, now: number): string {
  if (!lastTapAt) return "Waiting for first tap";
  const seconds = Math.max(0, Math.floor((now - lastTapAt) / 1000));
  if (seconds < 5) return "Just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.floor(minutes / 60)}h ago`;
}

function UrlField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
}) {
  const valid = isSafeHttpUrl(value);
  return (
    <label className="block">
      <span className="mb-1.5 block text-[0.62rem] font-bold uppercase tracking-[0.12em] text-ink/45">
        {label}
      </span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          inputClass,
          "py-2.5 text-xs",
          !valid && "border-coral/50 focus:border-coral focus:ring-coral/10",
        )}
        spellCheck={false}
        inputMode="url"
      />
      {!valid && (
        <p className="mt-1 text-[0.62rem] font-semibold text-coral">
          Use a full http(s) URL.
        </p>
      )}
      {valid && hint && (
        <p className="mt-1 truncate text-[0.62rem] text-ink/30">{hint}</p>
      )}
    </label>
  );
}

function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-2xl border border-ink/10 bg-white/45 p-3">
      <div>
        <p className="text-xs font-bold text-ink/75">{label}</p>
        <p className="mt-0.5 text-[0.65rem] leading-relaxed text-ink/40">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 h-6 w-11 shrink-0 rounded-full border transition",
          checked
            ? "border-forest bg-forest"
            : "border-ink/15 bg-ink/10",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition",
            checked ? "left-[1.35rem]" : "left-0.5",
          )}
        />
      </button>
    </div>
  );
}

function DestinationIcon({ url, className }: { url: string; className?: string }) {
  const kind = destinationKind(url);
  if (kind === "whatsapp") return <WhatsAppIcon className={className} />;
  if (kind === "instagram") return <InstagramIcon className={className} />;
  if (kind === "review") return <GoogleIcon className={className} />;
  if (kind === "menu") return <MenuIcon className={className} />;
  return <LinkIcon className={className} />;
}

export function DemoPlayground() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [presetId, setPresetId] = useState<DemoPresetId>("cafe");
  const [config, setConfig] = useState<DemoConfig>(() =>
    createDemoConfig("cafe"),
  );
  const [timePreview, setTimePreview] = useState<TimePreview>("auto");
  const [taps, setTaps] = useState(0);
  const [lastTapAt, setLastTapAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/me", { cache: "no-store", signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { authenticated?: boolean } | null) => {
        setIsAuthenticated(Boolean(data?.authenticated));
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const preset = useMemo(
    () => DEMO_PRESET_LIST.find((entry) => entry.id === presetId)!,
    [presetId],
  );

  const previewMinutes =
    timePreview === "auto"
      ? undefined
      : TIME_PREVIEWS.find((entry) => entry.id === timePreview)?.minutes;

  const resolved = useMemo(
    () => resolveDemoDestination(config, new Date(), previewMinutes),
    [config, previewMinutes],
  );

  const validConfig = useMemo(
    () => demoConfigSchema.safeParse(config).success,
    [config],
  );

  const publicBase = (
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://taplink.app"
  ).replace(/\/+$/, "");
  const shortUrl = `${publicBase}/${config.slug || "demo"}`;

  const lastTapLabel = relativeTapLabel(lastTapAt, now);

  function updateConfig(patch: Partial<DemoConfig>) {
    setConfig((current) => ({
      ...current,
      ...patch,
      updatedAt: new Date().toISOString(),
    }));
  }

  function updateRuleMode(mode: DemoRuleMode) {
    updateConfig({ ruleMode: mode });
  }

  function switchPreset(id: DemoPresetId) {
    setPresetId(id);
    setConfig(createDemoConfig(id));
    setTimePreview("auto");
    setTaps(0);
    setLastTapAt(null);
  }

  function updateWindow(id: string, url: string) {
    updateConfig({
      timeWindows: config.timeWindows.map((window) =>
        window.id === id ? { ...window, url } : window,
      ),
    });
  }

  function simulateTap() {
    setTaps((count) => count + 1);
    setLastTapAt(Date.now());
    setNow(Date.now());
    setPulse(true);
    window.setTimeout(() => setPulse(false), 420);
  }

  function claimSetup() {
    if (!validConfig) return;
    router.push(buildDemoCheckoutHref(config, isAuthenticated));
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.04fr_0.96fr] lg:gap-10">
      {/* ---------------------------------------------------------------- */}
      {/* Live controls                                                     */}
      {/* ---------------------------------------------------------------- */}
      <section className="rounded-[2rem] border border-ink/10 bg-paper/85 p-4 shadow-soft sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-coral">
              Live controls
            </p>
            <h2 className="mt-1.5 font-display text-3xl leading-none text-ink">
              Build your tap.
            </h2>
            <p className="mt-2 max-w-sm text-xs leading-relaxed text-ink/45">
              Edit the URL, flip a rule, tap the card. Nothing is saved to a
              server and no signup is needed.
            </p>
          </div>
          <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-ink/10 bg-cream/70 px-3 py-1.5 text-[0.6rem] font-bold uppercase tracking-[0.1em] text-ink/40 sm:inline-flex">
            <NfcIcon className="h-3.5 w-3.5" />
            Simulator
          </span>
        </div>

        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          {DEMO_PRESET_LIST.map((entry) => {
            const active = entry.id === presetId;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => switchPreset(entry.id)}
                className={cn(
                  "rounded-2xl border p-3 text-left transition",
                  active
                    ? "border-ink bg-ink text-cream shadow-sm"
                    : "border-ink/10 bg-white/50 text-ink hover:border-ink/25 hover:bg-white",
                )}
              >
                <span
                  className={cn(
                    "inline-flex rounded-full px-2 py-0.5 text-[0.52rem] font-extrabold uppercase tracking-[0.1em]",
                    active ? "bg-cream/15 text-lime" : entry.accent,
                  )}
                >
                  {entry.category}
                </span>
                <span className="mt-1.5 block text-xs font-bold leading-snug">
                  {entry.name}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 rounded-2xl border border-ink/10 bg-cream/55 p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[0.58rem] font-bold uppercase tracking-[0.14em] text-ink/35">
                Active rule
              </p>
              <p className="mt-0.5 text-sm font-bold text-ink">
                {config.review.enabled
                  ? "Post-bill Google review"
                  : RULE_LABELS[config.ruleMode]}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-2.5 py-1 text-[0.58rem] font-bold text-forest">
              <span className="h-1.5 w-1.5 rounded-full bg-forest" />
              {resolved.label}
            </span>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {presetId === "cafe" && (
            <>
              <Toggle
                checked={config.ruleMode === "time"}
                onChange={(checked) =>
                  updateRuleMode(checked ? "time" : "static")
                }
                label="Time-based menu routing"
                description="Breakfast 08:00–12:00, all-day menu 12:00–23:00. Off means one menu all day."
              />

              {config.ruleMode === "time" && (
                <div className="rounded-2xl border border-ink/10 bg-white/45 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-ink/45">
                      Preview time
                    </p>
                    <div className="flex rounded-full bg-cream/70 p-0.5">
                      {TIME_PREVIEWS.map((entry) => (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => setTimePreview(entry.id)}
                          className={cn(
                            "rounded-full px-2.5 py-1 text-[0.6rem] font-bold transition",
                            timePreview === entry.id
                              ? "bg-ink text-cream"
                              : "text-ink/40 hover:text-ink",
                          )}
                        >
                          {entry.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-3 space-y-2">
                    {config.timeWindows.map((window) => {
                      const isActiveWindow =
                        resolved.reason === "time_window" &&
                        resolved.label === window.label;
                      return (
                        <div
                          key={window.id}
                          className={cn(
                            "rounded-xl border p-2.5",
                            isActiveWindow
                              ? "border-forest/30 bg-forest/[0.05]"
                              : "border-ink/10 bg-white/50",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[0.65rem] font-bold text-ink/70">
                              {window.label}
                            </p>
                            <span className="font-mono text-[0.58rem] text-ink/35">
                              {window.start}–{window.end}
                            </span>
                          </div>
                          <input
                            value={window.url}
                            onChange={(event) =>
                              updateWindow(window.id, event.target.value)
                            }
                            className={cn(
                              inputClass,
                              "mt-1.5 py-1.5 text-[0.65rem]",
                              !isSafeHttpUrl(window.url) &&
                                "border-coral/50",
                            )}
                            inputMode="url"
                            spellCheck={false}
                            aria-label={`${window.label} URL`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <Toggle
                checked={config.review.enabled}
                onChange={(checked) =>
                  updateConfig({
                    review: { ...config.review, enabled: checked },
                  })
                }
                label="Post-bill Google Review Mode"
                description="When on, the same tap opens your Google review form instead of the menu."
              />

              {config.review.enabled && (
                <UrlField
                  label="Google review URL"
                  value={config.review.url}
                  onChange={(url) =>
                    updateConfig({ review: { ...config.review, url } })
                  }
                />
              )}
            </>
          )}

          {presetId === "clinic" && (
            <>
              <div className="grid grid-cols-3 gap-2">
                {preset.quickLinks.map((link) => {
                  const active =
                    link.kind === "review"
                      ? config.review.enabled
                      : !config.review.enabled && config.targetUrl === link.url;
                  return (
                    <button
                      key={link.id}
                      type="button"
                      onClick={() => {
                        if (link.kind === "review") {
                          updateConfig({
                            review: { ...config.review, enabled: !active },
                          });
                          return;
                        }
                        updateConfig({
                          targetUrl: link.url,
                          ruleMode: "static",
                          review: { ...config.review, enabled: false },
                        });
                      }}
                      className={cn(
                        "flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center text-[0.58rem] font-bold transition",
                        active
                          ? "border-forest bg-forest text-cream shadow-sm"
                          : "border-ink/10 bg-white/50 text-ink/55 hover:border-ink/25 hover:text-ink",
                      )}
                    >
                      {link.kind === "whatsapp" && (
                        <WhatsAppIcon className="h-4 w-4" />
                      )}
                      {link.kind === "instagram" && (
                        <InstagramIcon className="h-4 w-4" />
                      )}
                      {link.kind === "review" && (
                        <GoogleIcon className="h-4 w-4" />
                      )}
                      {link.kind !== "whatsapp" &&
                        link.kind !== "instagram" &&
                        link.kind !== "review" && (
                          <LinkIcon className="h-4 w-4" />
                        )}
                      {link.label}
                    </button>
                  );
                })}
              </div>

              <UrlField
                label="Reception tap destination"
                value={config.targetUrl}
                onChange={(targetUrl) =>
                  updateConfig({ targetUrl, ruleMode: "static" })
                }
                hint={destinationHost(config.targetUrl)}
              />

              {config.review.enabled && (
                <UrlField
                  label="Google review URL"
                  value={config.review.url}
                  onChange={(url) =>
                    updateConfig({ review: { ...config.review, url } })
                  }
                />
              )}
            </>
          )}

          {presetId === "retail" && (
            <>
              <Toggle
                checked={config.campaign.live}
                onChange={(live) =>
                  updateConfig({
                    campaign: { ...config.campaign, live },
                    ruleMode: "campaign",
                  })
                }
                label="Weekend sale campaign is live"
                description="On: counter taps open the sale. Off: every tap automatically falls back to the main catalogue."
              />

              <UrlField
                label="Campaign URL"
                value={config.campaign.url}
                onChange={(url) =>
                  updateConfig({
                    campaign: { ...config.campaign, url },
                    ruleMode: "campaign",
                  })
                }
              />

              <UrlField
                label="Main catalogue fallback"
                value={config.campaign.fallbackUrl}
                onChange={(fallbackUrl) =>
                  updateConfig({
                    campaign: { ...config.campaign, fallbackUrl },
                  })
                }
                hint="Used automatically when the campaign ends."
              />

              <div className="rounded-2xl border border-dashed border-ink/15 bg-cream/40 p-3 text-[0.65rem] leading-relaxed text-ink/45">
                <span className="font-bold text-ink/65">
                  {config.campaign.live
                    ? "Campaign live."
                    : "Campaign ended."}
                </span>{" "}
                The router keeps the same QR code and switches the destination at
                tap time — no reprint.
              </div>
            </>
          )}

          <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
            <label className="block">
              <span className="mb-1.5 block text-[0.62rem] font-bold uppercase tracking-[0.12em] text-ink/45">
                Demo slug
              </span>
              <div className="flex items-center rounded-2xl border border-ink/15 bg-white/75 px-3 shadow-sm focus-within:border-forest/55 focus-within:ring-4 focus-within:ring-forest/10">
                <span className="shrink-0 font-mono text-[0.62rem] text-ink/30">
                  /
                </span>
                <input
                  value={config.slug}
                  onChange={(event) =>
                    updateConfig({ slug: sanitizeSlug(event.target.value) })
                  }
                  className="min-w-0 flex-1 bg-transparent py-2.5 font-mono text-xs text-ink outline-none"
                  spellCheck={false}
                  maxLength={48}
                  aria-label="Demo slug"
                />
              </div>
            </label>
            <button
              type="button"
              onClick={simulateTap}
              className={buttonClass(
                "accent",
                "lg",
                cn(
                  "transition-transform duration-200",
                  pulse && "scale-[1.02]",
                ),
              )}
            >
              <NfcIcon className="h-4 w-4" />
              Simulate NFC/QR tap
            </button>
          </div>

          {!validConfig && (
            <p className="rounded-xl border border-coral/20 bg-coral/[0.06] px-3 py-2 text-[0.65rem] font-semibold text-coral-deep">
              Fix the highlighted URL or slug before claiming this setup.
            </p>
          )}

          <button
            type="button"
            onClick={claimSetup}
            disabled={!validConfig}
            className={buttonClass(
              "primary",
              "lg",
              "w-full disabled:pointer-events-none disabled:opacity-50",
            )}
          >
            Claim &amp; Go Live with This Setup
            <ArrowRightIcon className="h-4 w-4" />
          </button>
          <p className="text-center text-[0.6rem] leading-relaxed text-ink/30">
            {isAuthenticated
              ? "Your setup is attached to your workspace and provisioned after payment."
              : "Sign in with a magic link, pay via Razorpay, and your first link is created automatically."}
          </p>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Phone preview + telemetry                                         */}
      {/* ---------------------------------------------------------------- */}
      <section className="lg:sticky lg:top-24 lg:self-start">
        <div className="grid grid-cols-2 gap-2.5">
          <div
            className="rounded-2xl border border-ink/10 bg-paper/85 p-3.5 shadow-soft"
            aria-live="polite"
          >
            <p className="text-[0.58rem] font-bold uppercase tracking-[0.14em] text-ink/35">
              Total taps
            </p>
            <p className="mt-1 font-display text-3xl leading-none text-ink">
              {taps}
            </p>
            <p className="mt-1 text-[0.6rem] text-ink/35">
              {taps === 1 ? "1 simulated tap" : `${taps} simulated taps`}
            </p>
          </div>
          <div className="rounded-2xl border border-ink/10 bg-paper/85 p-3.5 shadow-soft">
            <p className="text-[0.58rem] font-bold uppercase tracking-[0.14em] text-ink/35">
              Last tap
            </p>
            <p className="mt-1 text-lg font-bold leading-none text-ink">
              {lastTapAt ? lastTapLabel : "—"}
            </p>
            <p className="mt-1 text-[0.6rem] text-ink/35">
              {lastTapAt
                ? new Date(lastTapAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "Tap the simulator"}
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-hidden rounded-[2.4rem] border border-ink/10 bg-forest-deep p-4 shadow-lift sm:p-5">
          <div className="mb-3 flex items-center justify-between text-cream/40">
            <span className="text-[0.58rem] font-bold uppercase tracking-[0.16em]">
              Live preview
            </span>
            <span className="inline-flex items-center gap-1.5 text-[0.58rem] font-bold text-lime/70">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lime" />
              {resolved.reason === "campaign_fallback"
                ? "fallback"
                : "resolving"}
            </span>
          </div>

          <div className="mx-auto w-full max-w-[19rem] rounded-[2.2rem] border-[6px] border-ink bg-cream p-2 shadow-2xl">
            <div className="relative overflow-hidden rounded-[1.7rem] bg-paper">
              <div className="flex items-center justify-between border-b border-ink/[0.07] px-3 py-2">
                <span className="font-mono text-[0.55rem] font-bold text-ink/45">
                  9:41
                </span>
                <span className="h-4 w-20 rounded-full bg-ink/90" />
                <span className="flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-ink/25" />
                  <span className="h-1.5 w-3 rounded-sm bg-ink/25" />
                  <span className="h-1.5 w-4 rounded-sm border border-ink/25" />
                </span>
              </div>

              <div className="px-4 pb-4 pt-5">
                <div className="flex items-center justify-between">
                  <span className="text-[0.55rem] font-extrabold uppercase tracking-[0.16em] text-coral">
                    {preset.category}
                  </span>
                  <span className="rounded-full border border-ink/10 px-2 py-0.5 text-[0.5rem] font-bold uppercase tracking-[0.08em] text-ink/35">
                    TapLink
                  </span>
                </div>
                <p className="mt-2 font-display text-xl leading-tight text-ink">
                  {config.businessName}
                </p>
                <p className="mt-1 text-[0.62rem] leading-relaxed text-ink/45">
                  {preset.tagline}
                </p>

                <div
                  className={cn(
                    "mt-4 rounded-2xl border p-3.5 transition duration-200",
                    pulse
                      ? "border-forest/30 bg-lime/20"
                      : "border-ink/10 bg-white/70",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest/10 text-forest">
                      <DestinationIcon
                        url={resolved.url}
                        className="h-4 w-4"
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[0.55rem] font-bold uppercase tracking-[0.12em] text-ink/35">
                        Sends guests to
                      </p>
                      <p className="mt-0.5 truncate text-xs font-bold text-ink">
                        {resolved.label}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[0.58rem] text-forest/70">
                        {destinationHost(resolved.url)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between rounded-full bg-forest px-3 py-2 text-[0.62rem] font-bold text-cream">
                    <span>Open destination</span>
                    <ArrowRightIcon className="h-3.5 w-3.5 text-lime" />
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-dashed border-ink/15 p-3">
                  <p className="text-[0.55rem] font-bold uppercase tracking-[0.14em] text-ink/35">
                    Rule trace
                  </p>
                  <div className="mt-2 space-y-1.5">
                    <div className="flex items-center gap-2 text-[0.6rem] text-ink/55">
                      <CheckIcon className="h-3 w-3 text-forest" />
                      {config.review.enabled
                        ? "Review override enabled"
                        : config.ruleMode === "time"
                          ? "Time window checked in " + config.timezone
                          : config.ruleMode === "campaign"
                            ? "Campaign window checked"
                            : "Always-on destination"}
                    </div>
                    <div className="flex items-center gap-2 text-[0.6rem] text-ink/55">
                      <CheckIcon className="h-3 w-3 text-forest" />
                      {config.ruleMode === "time"
                        ? "Fallback: same menu after hours"
                        : config.ruleMode === "campaign"
                          ? "Fallback: main catalogue"
                          : "Fallback: primary URL"}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-cream/10 bg-cream/[0.06] p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/qr?value=${encodeURIComponent(shortUrl)}&format=svg&size=160`}
              alt={`QR code for ${shortUrl}`}
              className="h-16 w-16 shrink-0 rounded-lg bg-white p-1"
              width={64}
              height={64}
            />
            <div className="min-w-0">
              <p className="text-[0.55rem] font-bold uppercase tracking-[0.14em] text-cream/35">
                Demo QR · same card forever
              </p>
              <p className="mt-1 truncate font-mono text-[0.65rem] text-cream/70">
                {shortUrl.replace(/^https?:\/\//, "")}
              </p>
              <p className="mt-0.5 text-[0.58rem] text-cream/35">
                Editing a rule never changes this code.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-2xl border border-ink/10 bg-paper/60 p-3 text-[0.62rem] leading-relaxed text-ink/40">
          <QrCodeIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" />
          <p>
            <span className="font-bold text-ink/60">Try it:</span> flip the
            campaign off, switch the café to 08:30, or turn on review mode — the
            phone and rule trace update before the tap.
          </p>
        </div>
      </section>
    </div>
  );
}
