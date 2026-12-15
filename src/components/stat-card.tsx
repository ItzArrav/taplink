import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

/**
 * A quiet stat: label, number, one line of context. No icon tile, no accent
 * stripe — the number itself carries the hierarchy.
 */
export function StatCard({
  label,
  value,
  detail,
  className,
}: {
  label: string;
  value: number | string;
  detail?: string;
  icon?: React.ReactNode;
  accent?: "none" | "forest" | "coral" | "lime";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative rounded-xl border border-ink/10 bg-paper px-4 py-4 sm:px-5 sm:py-5",
        className,
      )}
    >
      <p className="text-xs leading-none text-ink/45">{label}</p>
      <p className="mt-2.5 text-[2rem] leading-none tracking-[-0.04em] text-ink tabular-nums">
        {typeof value === "number" ? formatNumber(value) : value}
      </p>
      {detail && (
        <p className="mt-2.5 text-xs leading-relaxed text-ink/45">{detail}</p>
      )}
    </div>
  );
}
