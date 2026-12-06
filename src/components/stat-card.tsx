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
        "relative overflow-hidden rounded-3xl border border-ink/10 bg-paper/90 p-5 shadow-[0_18px_45px_-38px_rgba(24,36,28,0.5)]",
        className,
      )}
    >
      {accent !== "none" && (
        <span
          className={cn(
            "absolute -right-6 -top-8 h-24 w-24 rounded-full blur-2xl",
            accent === "forest" && "bg-forest/20",
            accent === "coral" && "bg-coral/15",
            accent === "lime" && "bg-lime/50",
          )}
        />
      )}
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-[0.66rem] font-bold uppercase tracking-[0.14em] text-ink/45">
            {label}
          </p>
          <p className="mt-2 font-display text-[2.15rem] leading-none tracking-[-0.04em] text-ink">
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
