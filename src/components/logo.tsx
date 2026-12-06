import Link from "next/link";
import { NfcIcon } from "@/components/icons";
import { cn } from "@/lib/cn";

export function Logo({
  href = "/",
  tone = "dark",
  compact = false,
  className,
}: {
  href?: string;
  tone?: "dark" | "light";
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label="TapLink home"
      className={cn("group inline-flex items-center gap-2.5", className)}
    >
      <span
        className={cn(
          "relative grid h-10 w-10 place-items-center overflow-hidden rounded-[14px] transition group-hover:-rotate-3",
          tone === "dark"
            ? "bg-forest-deep text-cream shadow-sm"
            : "bg-lime text-forest-deep",
        )}
      >
        <NfcIcon className="h-5 w-5" strokeWidth={2.1} />
        <span className="absolute -right-2 -top-2 h-5 w-5 rounded-full bg-coral/80" />
      </span>
      {!compact && (
        <span
          className={cn(
            "font-display text-[1.55rem] font-semibold tracking-[-0.04em]",
            tone === "dark" ? "text-ink" : "text-cream",
          )}
        >
          TapLink
        </span>
      )}
    </Link>
  );
}
