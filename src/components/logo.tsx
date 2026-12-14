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
          "grid h-9 w-9 place-items-center rounded-lg transition",
          tone === "dark"
            ? "bg-forest-deep text-cream"
            : "bg-lime text-forest-deep",
        )}
      >
        <NfcIcon className="h-[18px] w-[18px]" strokeWidth={2.1} />
      </span>
      {!compact && (
        <span
          className={cn(
            " text-[1.4rem] font-semibold tracking-[-0.03em]",
            tone === "dark" ? "text-ink" : "text-cream",
          )}
        >
          TapLink
        </span>
      )}
    </Link>
  );
}
