import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

export function StatCard({
  label,
  value,
  detail,
  icon,
  accent = "none",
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
        "relative overflow-hidden rounded-xl border border-ink/10 bg-paper p-5",
        accent === "forest" && "border-l-2 border-l-forest",
        accent === "coral" && "border-l-2 border-l-coral",
        accent === "lime" && "border-l-2 border-l-moss",
        className,
      )}
    >
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-[0.66rem] font-semibold text-ink/45">
            {label}
          </p>
          <p className="mt-2 text-[2.15rem] leading-none tracking-[-0.04em] text-ink">
            {typeof value === "number" ? formatNumber(value) : value}
          </p>
          {detail && (
            <p className="mt-2.5 text-xs leading-relaxed text-ink/40">
              {detail}
            </p>
          )}
        </div>
        {icon && (
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl border border-ink/10 bg-white/60 text-ink/50">
            {icon}
          </span>
        )}
      </div>
    </div>
  );
}
