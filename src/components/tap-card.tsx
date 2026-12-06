import { GeneratedQr } from "@/components/generated-qr";
import { NfcIcon } from "@/components/icons";
import { cn } from "@/lib/cn";

export async function TapCardVisual({
  code,
  qrValue,
  label = "Tap to leave a review",
  status = "live",
  statusLabel = "Live destination",
  showStatus = true,
  className,
  rotate = false,
}: {
  code: string;
  qrValue: string;
  label?: string;
  status?: "live" | "waiting";
  statusLabel?: string;
  showStatus?: boolean;
  className?: string;
  rotate?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[1.6rem] border border-ink/10 bg-paper p-5 shadow-lift sm:p-6",
        rotate && "-rotate-2",
        className,
      )}
    >
      <div className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-lime/40 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-14 -left-10 h-32 w-32 rounded-full bg-coral/10 blur-2xl" />

      <div className="relative flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-forest-deep text-lime">
            <NfcIcon className="h-4 w-4" strokeWidth={2.1} />
          </span>
          <div>
            <p className="text-[0.6rem] font-extrabold uppercase tracking-[0.2em] text-ink/40">
              TapLink
            </p>
            <p className="text-xs font-bold text-ink/80">NFC + QR card</p>
          </div>
        </div>
      </div>

      <div className="relative mt-5 flex items-center gap-4">
        <div className="w-[6.9rem] shrink-0 rounded-2xl border border-ink/10 bg-white p-2.5 sm:w-32">
          <GeneratedQr
            value={qrValue}
            className="aspect-square w-full"
            light="#ffffff"
          />
        </div>
        <div className="min-w-0">
          <p className="font-display text-[1.35rem] leading-[1.05] text-ink sm:text-2xl">
            {label}
          </p>
          <p className="mt-2 text-[0.7rem] leading-relaxed text-ink/45">
            Scan or tap. No app needed.
          </p>
          {showStatus && (
            <div
              className={cn(
                "mt-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.6rem] font-bold",
                status === "live"
                  ? "bg-forest/10 text-forest"
                  : "bg-coral/10 text-coral-deep",
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  status === "live"
                    ? "animate-pulse bg-forest"
                    : "bg-coral",
                )}
              />
              {statusLabel}
            </div>
          )}
        </div>
      </div>

      <div className="relative mt-5 flex items-end justify-between border-t border-dashed border-ink/15 pt-4">
        <div>
          <p className="text-[0.55rem] font-bold uppercase tracking-[0.16em] text-ink/35">
            Permanent short link
          </p>
          <p className="mt-1 font-mono text-[0.7rem] font-semibold text-ink/60">
            /c/{code}
          </p>
        </div>
        <NfcIcon
          className="h-5 w-5 text-ink/20"
          strokeWidth={2}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
