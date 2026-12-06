"use client";

import { buttonClass } from "@/components/ui/styles";

export function PrintButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={buttonClass("primary", "md", className)}
    >
      Print stand card
    </button>
  );
}
