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
}: {
  code: string;
  qrValue: string;
  label?: string;
  status?: "live" | "waiting";
  statusLabel?: string;
  showStatus?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg border border-ink/10 bg-paper p-5 sm:p-6",
        className,
      )}
    >

      <div className="relative flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-forest-deep text-lime">
            <NfcIcon className="h-4 w-4" strokeWidth={2.1} />
          </span>
          <div>
            <p className="text-[0.7rem] font-semibold text-ink/40">
              TapLink
            </p>
            <p className="text-xs font-semibold text-ink/80">NFC + QR card</p>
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
          <p className=" text-[1.35rem] leading-[1.05] text-ink sm:text-2xl">
            {label}
          </p>
          <p className="mt-2 text-[0.7rem] leading-relaxed text-ink/45">
            Scan or tap. No app needed.
          </p>
          {showStatus && (
            <div
              className={cn(
                "mt-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.7rem] font-semibold",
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
          <p className="text-[0.68rem] font-semibold text-ink/35">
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
