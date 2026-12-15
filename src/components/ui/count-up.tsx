import { cn } from "@/lib/cn";

/**
 * Formats a number for inline display. Prices and scan counts are shown
 * exactly as given; no count-up animation so values never appear mid-tick.
 */
export function CountUp({
  value,
  prefix = "",
  suffix = "",
  className,
}: {
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  return (
    <span className={cn("tabular-nums", className)}>
      {prefix}
      {Math.round(value).toLocaleString("en-IN")}
      {suffix}
    </span>
  );
}
