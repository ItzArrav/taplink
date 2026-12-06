"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  buttonClass,
  inputClass,
  labelClass,
  selectClass,
} from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import type { ShortLinkRecord } from "@/lib/short-links";
import { setAcceptingOrders } from "../actions";
import {
  createShortLinkAction,
  deleteShortLink,
  saveVenueSettings,
  setShortLinkActive,
  syncAggregatorMenuNow,
} from "./actions";

type Toast = { message: string; tone: "success" | "error" };

type TableOption = {
  id: string;
  name: string;
  code: string;
  zone: string | null;
  status: string;
};

export function VenueSettings({
  venue,
  baseUrl,
  tables,
  links,
}: {
  venue: {
    id: string;
    name: string;
    slug: string;
    branchId: string | null;
    upiVpa: string | null;
    googleReviewUrl: string | null;
    acceptingOrders: boolean;
    currency: string;
  };
  baseUrl: string;
  tables: TableOption[];
  links: ShortLinkRecord[];
}) {
  const router = useRouter();
  const [upiVpa, setUpiVpa] = useState(venue.upiVpa ?? "");
  const [googleReviewUrl, setGoogleReviewUrl] = useState(
    venue.googleReviewUrl ?? "",
  );
  const [accepting, setAccepting] = useState(venue.acceptingOrders);
  const [savingSettings, setSavingSettings] = useState(false);
  const [acceptingBusy, setAcceptingBusy] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);

  const [label, setLabel] = useState("");
  const [slug, setSlug] = useState("");
  const [mode, setMode] = useState<"table" | "url">("table");
  const [tableId, setTableId] = useState(tables[0]?.id ?? "");
  const [targetUrl, setTargetUrl] = useState("");
  const [creating, setCreating] = useState(false);
  const [busyLink, setBusyLink] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    setAccepting(venue.acceptingOrders);
  }, [venue.acceptingOrders]);

  const absolute = useMemo(
    () => (slugValue: string) =>
      `${baseUrl.replace(/\/+$/, "")}/s/${slugValue}`,
    [baseUrl],
  );

  function showToast(message: string, tone: Toast["tone"]) {
    setToast({ message, tone });
  }

  async function saveSettings() {
    if (savingSettings) return;
    setSavingSettings(true);
    const result = await saveVenueSettings({ upiVpa, googleReviewUrl });
    setSavingSettings(false);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    showToast("Venue settings saved.", "success");
    router.refresh();
  }

  async function toggleAccepting() {
    if (acceptingBusy) return;
    const next = !accepting;
    setAcceptingBusy(true);
    const result = await setAcceptingOrders(next);
    setAcceptingBusy(false);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    setAccepting(next);
    showToast(
      next ? "Guest ordering resumed." : "Guest ordering paused.",
      "success",
    );
    router.refresh();
  }

  async function createLink() {
    if (creating) return;
    setCreating(true);
    const result = await createShortLinkAction({
      label,
      slug,
      targetUrl: mode === "url" ? targetUrl : "",
      tableId: mode === "table" ? tableId : "",
    });
    setCreating(false);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    setLabel("");
    setSlug("");
    setTargetUrl("");
    showToast("Short link created.", "success");
    router.refresh();
  }

  async function toggleLink(link: ShortLinkRecord) {
    setBusyLink(link.id);
    const result = await setShortLinkActive(link.id, !link.active);
    setBusyLink(null);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    router.refresh();
  }

  async function removeLink(link: ShortLinkRecord) {
    if (!window.confirm(`Delete /s/${link.slug}?`)) return;
    setBusyLink(link.id);
    const result = await deleteShortLink(link.id);
    setBusyLink(null);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    showToast("Short link deleted.", "success");
    router.refresh();
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      showToast("Link copied.", "success");
    } catch {
      showToast("Could not copy the link.", "error");
    }
  }

  async function syncMenu() {
    if (syncBusy) return;
    setSyncBusy(true);
    const result = await syncAggregatorMenuNow();
    setSyncBusy(false);
    showToast(
      result.ok ? "Menu availability sync triggered." : result.error,
      result.ok ? "success" : "error",
    );
  }

  return (
    <main className="container-page animate-rise min-w-0 py-7 sm:py-9">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-coral">
            {venue.name}
          </p>
          <h1 className="mt-1 font-display text-4xl leading-none text-ink sm:text-5xl">
            Venue settings.
          </h1>
          <p className="mt-2 text-sm text-ink/45">
            Receipts, table links, and integrations.
          </p>
        </div>
        <Link href="/venue" className={buttonClass("secondary", "sm")}>
          ← Back to orders
        </Link>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="min-w-0 rounded-[1.6rem] border border-ink/10 bg-paper/80 p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[0.6rem] font-bold uppercase tracking-[0.16em] text-forest">
                Guest ordering
              </p>
              <h2 className="mt-1 font-display text-2xl text-ink">
                {accepting ? "Open for orders" : "Paused"}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => void toggleAccepting()}
              disabled={acceptingBusy}
              className={buttonClass(
                accepting ? "lime" : "danger",
                "sm",
              )}
            >
              {acceptingBusy
                ? "Saving…"
                : accepting
                  ? "Pause orders"
                  : "Accept orders"}
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-ink/45">
            Stops new guest orders. Open tables and platform orders continue.
          </p>
        </section>

        <section className="min-w-0 rounded-[1.6rem] border border-ink/10 bg-paper/80 p-4 sm:p-5">
          <p className="text-[0.6rem] font-bold uppercase tracking-[0.16em] text-forest">
            Aggregator menu sync
          </p>
          <h2 className="mt-1 font-display text-2xl text-ink">
            Push availability
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-ink/45">
            Pushes current availability to configured partner webhooks.
          </p>
          <button
            type="button"
            onClick={() => void syncMenu()}
            disabled={syncBusy}
            className={buttonClass("secondary", "sm", "mt-3")}
          >
            {syncBusy ? "Syncing…" : "Sync menu now"}
          </button>
        </section>
      </div>

      <section className="mt-4 min-w-0 rounded-[1.6rem] border border-ink/10 bg-paper/80 p-4 sm:p-5">
        <p className="text-[0.6rem] font-bold uppercase tracking-[0.16em] text-forest">
          Receipts & payments
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="settings-upi" className={labelClass}>
              UPI VPA
            </label>
            <input
              id="settings-upi"
              value={upiVpa}
              onChange={(event) => setUpiVpa(event.target.value)}
              maxLength={120}
              placeholder="venue@upi"
              className={inputClass}
            />
          </div>
          <div className="min-w-0">
            <label htmlFor="settings-review" className={labelClass}>
              Google review URL or Place ID
            </label>
            <input
              id="settings-review"
              value={googleReviewUrl}
              onChange={(event) => setGoogleReviewUrl(event.target.value)}
              maxLength={2048}
              placeholder="https://g.page/r/.../review or ChIJ..."
              className={inputClass}
            />
          </div>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-ink/40">
          Paste a direct review/Maps link or a Place ID (ChIJ...). Leave blank
          to use a Google Maps search fallback.
        </p>
        <button
          type="button"
          onClick={() => void saveSettings()}
          disabled={savingSettings}
          className={buttonClass("primary", "sm", "mt-3")}
        >
          {savingSettings ? "Saving…" : "Save settings"}
        </button>
      </section>

      <section className="mt-4 min-w-0 rounded-[1.6rem] border border-ink/10 bg-paper/80 p-4 sm:p-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[0.6rem] font-bold uppercase tracking-[0.16em] text-forest">
              Local short links
            </p>
            <h2 className="mt-1 font-display text-2xl text-ink">
              Table stands & QR codes
            </h2>
          </div>
          <span className="text-[0.62rem] font-semibold text-ink/35">
            {links.length} link{links.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="mt-4 grid gap-3 rounded-2xl border border-ink/10 bg-white/45 p-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="min-w-0">
            <label htmlFor="link-label" className={labelClass}>
              Label
            </label>
            <input
              id="link-label"
              value={label}
              onChange={(event) => setLabel(event.target.value.slice(0, 120))}
              placeholder="Table 1 stand"
              className={inputClass}
            />
          </div>
          <div className="min-w-0">
            <label htmlFor="link-slug" className={labelClass}>
              Custom slug
            </label>
            <input
              id="link-slug"
              value={slug}
              onChange={(event) => setSlug(event.target.value.slice(0, 48))}
              placeholder="grand-table-1"
              className={inputClass}
            />
          </div>
          <div className="min-w-0">
            <label htmlFor="link-mode" className={labelClass}>
              Destination
            </label>
            <select
              id="link-mode"
              value={mode}
              onChange={(event) =>
                setMode(event.target.value === "url" ? "url" : "table")
              }
              className={selectClass}
            >
              <option value="table">Table menu</option>
              <option value="url">Custom URL</option>
            </select>
          </div>
          <div className="min-w-0">
            {mode === "table" ? (
              <>
                <label htmlFor="link-table" className={labelClass}>
                  Table
                </label>
                <select
                  id="link-table"
                  value={tableId}
                  onChange={(event) => setTableId(event.target.value)}
                  className={selectClass}
                >
                  {tables.length === 0 && (
                    <option value="">No tables yet</option>
                  )}
                  {tables.map((table) => (
                    <option key={table.id} value={table.id}>
                      {table.name}
                      {table.zone ? ` · ${table.zone}` : ""}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <>
                <label htmlFor="link-url" className={labelClass}>
                  Target URL
                </label>
                <input
                  id="link-url"
                  value={targetUrl}
                  onChange={(event) => setTargetUrl(event.target.value)}
                  placeholder="https://…"
                  className={inputClass}
                />
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => void createLink()}
            disabled={
              creating ||
              (mode === "table" ? !tableId : !targetUrl.trim())
            }
            className={buttonClass("lime", "sm", "sm:col-span-2 lg:col-span-4")}
          >
            {creating ? "Creating…" : "+ Create short link"}
          </button>
        </div>

        <div className="mt-4 grid gap-3">
          {links.length === 0 && (
            <p className="rounded-2xl border border-dashed border-ink/15 px-4 py-10 text-center text-xs text-ink/35">
              No short links yet. Create one for each table stand.
            </p>
          )}

          {links.map((link) => {
            const url = absolute(link.slug);
            const qrValue = encodeURIComponent(url);
            return (
              <div
                key={link.id}
                className={cn(
                  "flex min-w-0 flex-col gap-3 rounded-2xl border border-ink/10 bg-paper/90 p-3 sm:flex-row sm:items-center sm:justify-between",
                  !link.active && "opacity-60",
                )}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-[4.5rem] w-[4.5rem] shrink-0 place-items-center overflow-hidden rounded-xl border border-ink/10 bg-white p-1">
                    <Image
                      src={`/api/qr?value=${qrValue}`}
                      alt={`QR code for ${url}`}
                      width={64}
                      height={64}
                      unoptimized
                    />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-bold text-ink">
                        {link.label || `/s/${link.slug}`}
                      </p>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[0.52rem] font-bold uppercase tracking-[0.08em]",
                          link.active
                            ? "bg-forest/10 text-forest"
                            : "bg-ink/[0.06] text-ink/40",
                        )}
                      >
                        {link.active ? "Active" : "Paused"}
                      </span>
                      {link.tableCode && (
                        <span className="rounded-full border border-ink/10 bg-white/60 px-2 py-0.5 text-[0.52rem] font-bold uppercase tracking-[0.08em] text-ink/40">
                          {link.tableCode}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void copy(url)}
                      className="mt-1 block max-w-full truncate text-left text-[0.62rem] font-semibold text-forest underline-offset-2 hover:underline"
                      title={url}
                    >
                      {url}
                    </button>
                    <p className="mt-1 text-[0.58rem] font-semibold uppercase tracking-[0.08em] text-ink/30">
                      {formatNumber(link.tapCount)} taps
                      {link.targetUrl ? " · external" : " · table menu"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Link
                    href={`/venue/links/${link.id}/card`}
                    target="_blank"
                    className={buttonClass("secondary", "sm", "px-3")}
                  >
                    Stand card
                  </Link>
                  <a
                    href={`/api/qr?value=${qrValue}&format=png&download=1`}
                    className={buttonClass("secondary", "sm", "px-3")}
                  >
                    PNG
                  </a>
                  <button
                    type="button"
                    disabled={busyLink !== null}
                    onClick={() => void toggleLink(link)}
                    className={buttonClass("secondary", "sm", "px-3")}
                  >
                    {busyLink === link.id
                      ? "…"
                      : link.active
                        ? "Pause"
                        : "Resume"}
                  </button>
                  <button
                    type="button"
                    disabled={busyLink !== null}
                    onClick={() => void removeLink(link)}
                    className={buttonClass("danger", "sm", "px-3")}
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {toast && (
        <div
          className={cn(
            "fixed left-1/2 top-4 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-lg",
            toast.tone === "success"
              ? "border-forest/20 bg-forest text-cream"
              : "border-coral/30 bg-coral text-white",
          )}
          role="status"
        >
          {toast.message}
        </div>
      )}
    </main>
  );
}
