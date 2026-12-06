"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  generateCards,
  type GenerateState,
} from "@/app/admin/(protected)/cards/generate/actions";
import {
  ArrowRightIcon,
  CheckCircleIcon,
  DownloadIcon,
  QrCodeIcon,
  SparklesIcon,
  AlertIcon,
} from "@/components/icons";
import { CopyButton } from "@/components/ui/copy-button";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  buttonClass,
  inputClass,
  labelClass,
} from "@/components/ui/styles";

const initialState: GenerateState = { status: "idle" };

export function GenerateForm() {
  const [state, formAction] = useActionState(generateCards, initialState);

  function downloadCsv() {
    if (state.status !== "success") return;
    const header = "code,short_url\n";
    const rows = state.cards
      .map((card) => `${card.code},${card.shortUrl}`)
      .join("\n");
    const blob = new Blob([`\uFEFF${header}${rows}\n`], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `taplink-generated-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <form
        action={formAction}
        className="rounded-[2rem] border border-ink/10 bg-paper/90 p-6 shadow-soft sm:p-8"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[0.66rem] font-bold uppercase tracking-[0.16em] text-coral">
              Bulk generator
            </p>
            <h2 className="mt-1 font-display text-2xl text-ink sm:text-3xl">
              New card batch
            </h2>
          </div>
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-forest text-lime">
            <QrCodeIcon className="h-5 w-5" />
          </span>
        </div>

        {state.status === "error" && (
          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-coral/20 bg-coral/[0.06] px-4 py-3 text-sm text-coral-deep">
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-relaxed">{state.message}</p>
          </div>
        )}

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="quantity" className={labelClass}>
              How many cards?
            </label>
            <input
              id="quantity"
              name="quantity"
              type="number"
              min={1}
              max={100}
              defaultValue={25}
              required
              className={`${inputClass} h-14 text-2xl font-bold tabular-nums`}
            />
            <p className="mt-2 text-xs text-ink/40">
              1–100 per batch. Card numbers are guaranteed unique.
            </p>
          </div>

          <div>
            <label htmlFor="startNumber" className={labelClass}>
              Starting card number{" "}
              <span className="normal-case tracking-normal text-ink/30">
                (optional)
              </span>
            </label>
            <input
              id="startNumber"
              name="startNumber"
              type="number"
              min={1}
              max={999999999}
              placeholder="Auto"
              className={`${inputClass} h-14 text-2xl font-bold tabular-nums`}
            />
            <p className="mt-2 text-xs text-ink/40">
              Leave blank to continue from the last number. You can start at any
              free number, e.g. 223, 224, 225. Existing numbers are never
              overwritten.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-ink/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-sm text-[0.68rem] leading-relaxed text-ink/35">
            Cards are created as <span className="font-semibold">unassigned</span>{" "}
            with no destination. Print the QR + NFC, then hand them out.
          </p>
          <SubmitButton
            variant="primary"
            size="md"
            pendingLabel="Generating…"
          >
            <SparklesIcon className="h-4 w-4" />
            Generate batch
          </SubmitButton>
        </div>
      </form>

      {state.status === "success" && state.cards.length > 0 && (
        <div className="overflow-hidden rounded-[2rem] border border-forest/20 bg-paper/90 shadow-soft">
          <div className="flex flex-col justify-between gap-3 border-b border-ink/10 bg-forest/[0.04] p-5 sm:flex-row sm:items-center sm:px-6">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-forest text-lime">
                <CheckCircleIcon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-ink">
                  {state.cards.length}{" "}
                  {state.cards.length === 1 ? "card" : "cards"} created
                </p>
                <p className="text-[0.68rem] text-ink/40">
                  Unassigned and ready to print.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <CopyButton
                value={state.cards.map((card) => card.shortUrl).join("\n")}
                label="Copy all URLs"
                copiedLabel="All copied"
                variant="secondary"
                size="sm"
              />
              <button
                type="button"
                onClick={downloadCsv}
                className={buttonClass("secondary", "sm")}
              >
                <DownloadIcon className="h-3.5 w-3.5" />
                CSV of batch
              </button>
              <Link
                href="/admin/cards"
                className={buttonClass("primary", "sm")}
              >
                Open table
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="max-h-[26rem] overflow-auto">
            <ul className="divide-y divide-ink/[0.06]">
              {state.cards.map((card) => (
                <li
                  key={card.id}
                  className="flex flex-col justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center sm:px-6"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="rounded-lg border border-ink/10 bg-cream/60 px-2 py-1 font-mono text-xs font-bold text-ink/70">
                      {card.code}
                    </span>
                    <span className="truncate font-mono text-[0.68rem] text-ink/35">
                      {card.shortUrl}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <CopyButton
                      value={card.shortUrl}
                      label="Copy URL"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                    />
                    <a
                      href={`/api/cards/${card.id}/qr?format=png&download=1&v=2`}
                      className="inline-flex h-8 items-center rounded-full px-2 text-[0.62rem] font-bold text-ink/40 transition hover:bg-forest/10 hover:text-forest"
                    >
                      PNG
                    </a>
                    <a
                      href={`/api/cards/${card.id}/qr?format=svg&download=1&v=2`}
                      className="inline-flex h-8 items-center rounded-full px-2 text-[0.62rem] font-bold text-ink/40 transition hover:bg-forest/10 hover:text-forest"
                    >
                      SVG
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
