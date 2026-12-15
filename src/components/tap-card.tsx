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
    <div className={cn("ticket relative rounded-xl p-4 sm:p-6", className)}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-md bg-forest-deep text-cream">
            <NfcIcon className="h-4 w-4" strokeWidth={2.1} />
          </span>
          <div>
            <p className="text-[0.7rem] text-ink/45">TapLink</p>
            <p className="text-xs font-medium text-ink/80">NFC + QR card</p>
          </div>
        </div>
        <span className="font-mono text-[0.66rem] text-ink/35">/c/{code}</span>
      </div>

      <div className="mt-4 flex items-center gap-4 sm:mt-5">
        <div className="w-[6.9rem] shrink-0 rounded-lg border border-ink/10 bg-white p-2.5 sm:w-32">
          <GeneratedQr
            value={qrValue}
            className="aspect-square w-full"
            light="#ffffff"
            dark="#16382b"
          />
        </div>
        <div className="min-w-0">
          <p className="text-[1.3rem] font-medium leading-[1.1] text-ink sm:text-[1.4rem]">
            {label}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-ink/50">
            Scan or tap. No app needed.
          </p>
          {showStatus && (
            <span
              className={cn(
                "stamp mt-3",
                status === "live" ? "text-forest" : "text-coral-deep",
              )}
            >
              {statusLabel}
            </span>
          )}
        </div>
      </div>

      <div className="tear-line mt-4 flex items-end justify-between pt-3 sm:mt-5 sm:pt-4">
        <div>
          <p className="text-[0.68rem] text-ink/40">Permanent short link</p>
          <p className="mt-1 font-mono text-[0.72rem] text-ink/65">
            /c/{code}
          </p>
        </div>
        <NfcIcon
          className="h-5 w-5 text-ink/25"
          strokeWidth={2}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
