import { CopyButton } from "@/components/ui/copy-button";
import { DownloadIcon } from "@/components/icons";
import { buttonClass } from "@/components/ui/styles";
import { cardDisplayNumber } from "@/lib/card-number";

export function QrPanel({
  cardId,
  code,
  cardNumber,
  shortUrl,
  compact = false,
}: {
  cardId: string;
  code: string;
  cardNumber?: number | null;
  shortUrl: string;
  compact?: boolean;
}) {
  const numberLabel = cardDisplayNumber(cardNumber);

  return (
    <div>
      <div className="mx-auto w-full max-w-[15rem] rounded-[1.5rem] border border-ink/10 bg-white p-3 shadow-sm">
        <a
          href={`/api/cards/${cardId}/qr?format=png&download=1&v=2`}
          download
          title="Download PNG"
          aria-label={`Download PNG QR for card ${numberLabel || code}`}
          className="block"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/cards/${cardId}/qr?format=png&v=2`}
            alt={`QR code for card ${numberLabel || code}`}
            className="h-auto w-full"
            loading={compact ? "lazy" : "eager"}
          />
        </a>
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-2xl border border-ink/10 bg-cream/60 p-2 pl-3">
        <span className="min-w-0 flex-1 truncate font-mono text-[0.68rem] text-ink/55">
          {shortUrl.replace(/^https?:\/\//, "")}
        </span>
        <CopyButton value={shortUrl} label="Copy" size="sm" />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <a
          href={`/api/cards/${cardId}/qr?format=png&download=1&v=2`}
          className={buttonClass("secondary", "sm")}
          download
        >
          <DownloadIcon className="h-3.5 w-3.5" />
          PNG
        </a>
        <a
          href={`/api/cards/${cardId}/qr?format=svg&download=1&v=2`}
          className={buttonClass("secondary", "sm")}
          download
        >
          <DownloadIcon className="h-3.5 w-3.5" />
          SVG
        </a>
      </div>
      <p className="mt-2.5 text-center text-[0.62rem] leading-relaxed text-ink/30">
        Use PNG for physical printing. SVG is available for vector editing.
      </p>
    </div>
  );
}
