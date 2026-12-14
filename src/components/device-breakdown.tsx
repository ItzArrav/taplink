import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { DeviceType } from "@/types/database";

const DEVICE_META: Array<{
  key: DeviceType;
  label: string;
  color: string;
  dot: string;
}> = [
  { key: "mobile", label: "Mobile", color: "bg-forest", dot: "bg-forest" },
  { key: "desktop", label: "Desktop", color: "bg-coral", dot: "bg-coral" },
  { key: "tablet", label: "Tablet", color: "bg-moss", dot: "bg-moss" },
  { key: "bot", label: "Preview / bot", color: "bg-ink/25", dot: "bg-ink/25" },
  {
    key: "unknown",
    label: "Unknown",
    color: "bg-ink/10",
    dot: "bg-ink/10",
  },
];

export type DeviceCounts = Record<DeviceType, number>;

export function emptyDeviceCounts(): DeviceCounts {
  return { mobile: 0, tablet: 0, desktop: 0, bot: 0, unknown: 0 };
}

export function DeviceBreakdown({
  counts,
  tone = "light",
  className,
}: {
  counts: DeviceCounts;
  tone?: "light" | "dark";
  className?: string;
}) {
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const visible = DEVICE_META.filter((device) => counts[device.key] > 0);

  return (
    <div className={cn(className)}>
      <div
        className={cn(
          "flex h-2.5 w-full overflow-hidden rounded-full",
          tone === "dark" ? "bg-cream/10" : "bg-ink/[0.06]",
        )}
        aria-hidden="true"
      >
        {visible.length > 0 ? (
          visible.map((device) => (
            <span
              key={device.key}
              className={cn(device.color, "h-full")}
              style={{ width: `${(counts[device.key] / total) * 100}%` }}
            />
          ))
        ) : (
          <span className="h-full w-full bg-ink/[0.06]" />
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-3">
        {DEVICE_META.filter(
          (device) => device.key !== "unknown" || counts.unknown > 0,
        ).map((device) => (
          <div
            key={device.key}
            className="flex items-center justify-between gap-2 text-xs"
          >
            <span
              className={cn(
                "inline-flex items-center gap-1.5",
                tone === "dark" ? "text-cream/55" : "text-ink/50",
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", device.dot)} />
              {device.label}
            </span>
            <span
              className={cn(
                "font-semibold tabular-nums",
                tone === "dark" ? "text-cream/80" : "text-ink/75",
              )}
            >
              {formatNumber(counts[device.key])}
            </span>
          </div>
        ))}
      </div>

      {total === 0 && (
        <p
          className={cn(
            "mt-3 text-xs",
            tone === "dark" ? "text-cream/35" : "text-ink/35",
          )}
        >
          Device data will appear with your first scan.
        </p>
      )}
    </div>
  );
}
