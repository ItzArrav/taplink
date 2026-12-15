import type { OrderStatus } from "@/types/database";
import { cn } from "@/lib/cn";

/**
 * "Table 12" -> "12", "T1" -> "1", "Patio" -> "PA".
 * The brass table-number marker carries this short label everywhere.
 */
export function tableMarkLabel(name: string | null | undefined): string {
  const value = (name ?? "").trim();
  if (!value) return "T";
  const digits = value.match(/\d+/);
  if (digits) return digits[0].slice(0, 3);
  return value.replace(/^table\s+/i, "").slice(0, 2).toUpperCase() || "T";
}

/** Brass table-number plaque. One square, one number, no decoration. */
export function TableMark({
  label,
  size = "md",
  className,
}: {
  label: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-md border border-[#a8833b] bg-[#d7b46a] font-mono font-semibold leading-none text-[#211b0e] shadow-[inset_0_0_0_2px_rgb(255_255_255_/_0.25),0_1px_0_rgb(255_255_255_/_0.45)]",
        size === "sm" && "h-8 w-8 text-[0.82rem]",
        size === "md" && "h-10 w-10 text-base",
        size === "lg" && "h-16 w-16 text-2xl",
        className,
      )}
      aria-hidden="true"
    >
      {label}
    </span>
  );
}

const STAMP_TONE: Record<
  OrderStatus,
  { label: string; className: string }
> = {
  received: { label: "Received", className: "text-ink/60" },
  preparing: { label: "Preparing", className: "text-[#8a6100]" },
  ready: { label: "Ready", className: "text-forest" },
  served: { label: "Served", className: "text-ink/45" },
  completed: { label: "Completed", className: "text-ink/45" },
  cancelled: { label: "Cancelled", className: "text-coral-deep" },
};

/** Status rubber stamp used on chits, kitchen tickets and the diner's slip. */
export function StatusStamp({
  status,
  label,
  className,
}: {
  status: OrderStatus;
  label?: string;
  className?: string;
}) {
  const tone = STAMP_TONE[status];
  return (
    <span className={cn("stamp", tone.className, className)}>
      {label ?? tone.label}
    </span>
  );
}
