"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertIcon,
  CheckCircleIcon,
  DownloadIcon,
  QrCodeIcon,
  SparklesIcon,
} from "@/components/icons";
import { buttonClass, inputClass, labelClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import {
  generateDynamicQr,
  type DynamicQrCard,
  type GenerateQrState,
} from "./actions";

const initialState: GenerateQrState = { status: "idle" };

const QUANTITIES = [5, 10, 20];

export function DynamicQrGenerator({
  categoryKey,
  categoryLabel,
  prefix,
  description,
  inputLabel,
  placeholder,
  nextCodes,
  cards,
  showAll,
}: {
  categoryKey: string;
  categoryLabel: string;
  prefix: string;
  description: string;
  inputLabel: string;
  placeholder: string;
  nextCodes: string[];
  cards: DynamicQrCard[];
  showAll: boolean;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    generateDynamicQr,
    initialState,
  );
  const [quantity, setQuantity] = useState(10);
  const [pinCopied, setPinCopied] = useState(false);

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
    }
  }, [state, router]);

  function copyPinSheet() {
    if (cards.length === 0) return;
    const text = cards
      .map(
        (card) =>
          `${card.displayCode}  PIN: ${card.pin ?? "-"}  ${card.shortUrl}`,
      )
      .join("\n");
    navigator.clipboard?.writeText(text).catch(() => {});
    setPinCopied(true);
    window.setTimeout(() => setPinCopied(false), 1800);
  }

  function downloadAll() {
    cards.forEach((card, index) => {
      window.setTimeout(() => {
        const link = document.createElement("a");
        link.href = `/api/qr?value=${encodeURIComponent(card.shortUrl)}&format=png&download=1&size=1024`;
        link.download = `${card.displayCode}-${categoryLabel.replace(/\s+/g, "_")}.png`;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }, index * 220);
    });
  }

  return (
    <div className="mt-5 space-y-4">
      <form
        action={formAction}
        className="rounded-xl border border-ink/10 bg-paper p-5 sm:p-6"
      >
        <input type="hidden" name="category" value={categoryKey} />
        <input type="hidden" name="quantity" value={quantity} />

        <div className="flex flex-col justify-between gap-4 border-b border-ink/10 pb-4 lg:flex-row lg:items-start">
          <div>
            <p className="font-mono text-xs text-ink/40">
              Step 2 · {categoryLabel} batch
            </p>
            <h2 className="mt-1.5 text-xl font-medium text-ink sm:text-2xl">
              Quantity &amp; default link
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink/50">
              {description}
            </p>
            <span className="stamp mt-3 inline-block text-forest">
              Next codes: {nextCodes.join(", ")}
            </span>
          </div>

          <div className="flex shrink-0 flex-col gap-1.5 lg:items-end">
            <span className="text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-ink/40">
              Quantity
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {QUANTITIES.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setQuantity(value)}
                  aria-pressed={quantity === value}
                  className={cn(
                    "h-9 min-w-10 rounded-lg border px-3 font-mono text-xs transition",
                    quantity === value
                      ? "border-forest-deep bg-forest-deep text-cream"
                      : "border-ink/15 bg-paper text-ink/60 hover:border-ink/30 hover:text-ink",
                  )}
                >
                  {value}
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={50}
                value={quantity}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setQuantity(
                    Number.isFinite(next)
                      ? Math.min(Math.max(Math.trunc(next), 1), 50)
                      : 1,
                  );
                }}
                aria-label="Custom quantity"
                className="h-9 w-16 rounded-lg border border-ink/15 bg-white px-2 text-center font-mono text-xs text-ink outline-none focus:border-forest/55"
              />
            </div>
          </div>
        </div>

        {state.status === "error" && (
          <p
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-coral/20 bg-coral/[0.06] px-3 py-2 text-sm leading-relaxed text-coral-deep"
          >
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
            {state.message}
          </p>
        )}
        {state.status === "success" && (
          <p
            role="status"
            className="mt-4 flex items-start gap-2 rounded-lg border border-forest/20 bg-forest/[0.05] px-3 py-2 text-sm leading-relaxed text-forest"
          >
            <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
            {state.message}
          </p>
        )}

        <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
          <div>
            <label htmlFor="qr-destination" className={labelClass}>
              {inputLabel}
            </label>
            <input
              id="qr-destination"
              name="destination"
              type="text"
              maxLength={1024}
              placeholder={placeholder}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="qr-label" className={labelClass}>
              Label / batch tag (optional)
            </label>
            <input
              id="qr-label"
              name="label"
              type="text"
              maxLength={60}
              placeholder="e.g. Counter Pack"
              className={inputClass}
            />
          </div>
          <button
            type="submit"
            disabled={pending}
            className={buttonClass("primary", "md", "lg:min-w-40")}
          >
            <SparklesIcon className="h-4 w-4" />
            {pending ? "Generating…" : `Generate ${quantity} QRs`}
          </button>
        </div>
        <p className="mt-2 text-[0.7rem] leading-relaxed text-ink/40">
          Each QR gets a unique sequential code ({prefix}1, {prefix}2…) and a
          4-digit end-user PIN for editing the destination later. Leave the
          destination blank to let the end user set it after scanning.
        </p>
      </form>

      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-xs text-ink/40">Step 3</p>
            <h2 className="mt-1 text-lg font-medium text-ink">
              Download PNGs &amp; share the PIN
            </h2>
            <p className="mt-0.5 text-xs text-ink/45">
              {cards.length} {showAll ? "codes across all types" : `${categoryLabel} codes`}{" "}
              ready. Each end customer uses their 4-digit PIN to edit the
              destination later.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={
                showAll
                  ? `/admin/qr?type=${categoryKey}`
                  : `/admin/qr?type=${categoryKey}&all=1`
              }
              className={buttonClass("secondary", "sm")}
            >
              {showAll ? "Showing: All Types" : "Showing: Current Type"}
            </Link>
            <a
              href={`/api/admin/qr/export?type=${showAll ? "all" : categoryKey}`}
              className={buttonClass("secondary", "sm")}
            >
              <DownloadIcon className="h-3.5 w-3.5" />
              Export CSV
            </a>
            <button
              type="button"
              onClick={copyPinSheet}
              disabled={cards.length === 0}
              className={buttonClass("secondary", "sm")}
            >
              {pinCopied ? "PIN sheet copied" : "Copy PIN sheet"}
            </button>
            <button
              type="button"
              onClick={downloadAll}
              disabled={cards.length === 0}
              className={buttonClass("primary", "sm")}
            >
              <DownloadIcon className="h-3.5 w-3.5" />
              Download PNGs
            </button>
          </div>
        </div>

        {cards.length === 0 ? (
          <div className="mt-3 rounded-xl border border-ink/10 bg-paper px-6 py-12 text-center">
            <span className="mx-auto grid h-10 w-10 place-items-center rounded-lg border border-ink/10 text-ink/35">
              <QrCodeIcon className="h-5 w-5" />
            </span>
            <p className="mt-3 text-lg font-medium text-ink/75">
              No {categoryLabel} QR codes yet.
            </p>
            <p className="mt-1 text-sm text-ink/45">
              Pick a quantity above and generate your first batch.
            </p>
          </div>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {cards.map((card) => (
              <article
                key={card.id}
                className="ticket flex flex-col rounded-xl p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-md bg-forest-deep px-2 py-1 font-mono text-[0.72rem] text-cream">
                    {card.displayCode}
                  </span>
                  <span className="truncate text-right text-xs text-ink/45">
                    {card.label ?? "No label"}
                  </span>
                </div>

                <div className="mx-auto mt-3 w-full max-w-[10rem] rounded-lg border border-ink/10 bg-white p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/qr?value=${encodeURIComponent(card.shortUrl)}&format=svg`}
                    alt={`QR code for ${card.displayCode}`}
                    className="aspect-square w-full"
                  />
                </div>

                <dl className="mt-3 space-y-1 text-[0.7rem] leading-relaxed">
                  <div className="flex gap-1.5">
                    <dt className="text-ink/40">Link:</dt>
                    <dd className="truncate font-mono text-ink/65">
                      {card.shortUrl.replace(/^https?:\/\//, "")}
                    </dd>
                  </div>
                  <div className="flex gap-1.5">
                    <dt className="shrink-0 text-ink/40">Target:</dt>
                    <dd className="truncate text-ink/65">
                      {card.destination ?? "Not set yet"}
                    </dd>
                  </div>
                  <div className="flex gap-1.5">
                    <dt className="text-ink/40">End-User PIN:</dt>
                    <dd className="font-mono text-ink/80">
                      {card.pin ?? "—"}
                    </dd>
                  </div>
                  <div className="flex gap-1.5">
                    <dt className="text-ink/40">Scans:</dt>
                    <dd className="font-mono text-ink/65">{card.scans}</dd>
                  </div>
                </dl>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <a
                    href={`/api/qr?value=${encodeURIComponent(card.shortUrl)}&format=png&download=1&size=1024`}
                    className={buttonClass("secondary", "sm", "px-3")}
                  >
                    <DownloadIcon className="h-3.5 w-3.5" />
                    PNG
                  </a>
                  <Link
                    href={`/admin/cards/${card.id}`}
                    className={buttonClass("primary", "sm", "px-3")}
                  >
                    Edit QR
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
