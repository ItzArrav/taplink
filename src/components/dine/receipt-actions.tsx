"use client";

import { DownloadIcon } from "@/components/icons";
import { buttonClass } from "@/components/ui/styles";

export function ReceiptActions({ downloadHref }: { downloadHref: string }) {
  return (
    <div className="mt-6 flex flex-col gap-2 sm:flex-row">
      <button
        type="button"
        onClick={() => window.print()}
        className={buttonClass("primary", "md", "flex-1")}
      >
        🖨 Print / Save PDF
      </button>
      <a
        href={downloadHref}
        className={buttonClass("secondary", "md", "flex-1")}
      >
        <DownloadIcon className="h-4 w-4" />
        Download receipt
      </a>
    </div>
  );
}
