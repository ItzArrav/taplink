import { cn } from "@/lib/cn";

type Variant =
  | "primary"
  | "accent"
  | "secondary"
  | "ghost"
  | "lime"
  | "danger"
  | "dark-outline";
type Size = "sm" | "md" | "lg" | "icon";

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-[0.925rem] font-medium transition duration-150 ease-out hover:-translate-y-px active:translate-y-0 active:scale-[0.985] disabled:pointer-events-none disabled:opacity-55 motion-reduce:transform-none [-webkit-tap-highlight-color:transparent]";

const variants: Record<Variant, string> = {
  primary: "bg-forest-deep text-cream hover:bg-forest",
  accent: "bg-coral text-white hover:bg-coral-deep",
  secondary:
    "border border-ink/15 bg-paper text-ink hover:border-ink/30 hover:bg-white",
  ghost: "text-ink/65 hover:bg-ink/5 hover:text-ink",
  lime: "bg-lime text-forest-deep hover:bg-[#dcc07e]",
  danger:
    "border border-coral/25 bg-coral/5 text-coral-deep hover:border-coral/40 hover:bg-coral/10",
  "dark-outline":
    "border border-cream/20 text-cream hover:border-cream/35 hover:bg-cream/10",
};

const sizes: Record<Size, string> = {
  sm: "h-10 px-4 text-[13px]",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-[15px]",
  icon: "h-10 w-10",
};

export function buttonClass(
  variant: Variant = "primary",
  size: Size = "md",
  className?: string,
) {
  return cn(base, variants[variant], sizes[size], className);
}

export const inputClass =
  "w-full rounded-lg border border-ink/15 bg-white px-3.5 py-2.5 text-[0.95rem] text-ink placeholder:text-ink/35 outline-none transition focus:border-forest/55 focus:ring-2 focus:ring-forest/15";

export const selectClass =
  "w-full appearance-none rounded-lg border border-ink/15 bg-white px-3.5 py-2.5 pr-10 text-[0.95rem] text-ink outline-none transition focus:border-forest/55 focus:ring-2 focus:ring-forest/15";

export const textareaClass =
  "w-full resize-none rounded-lg border border-ink/15 bg-white px-3.5 py-2.5 text-[0.95rem] text-ink placeholder:text-ink/35 outline-none transition focus:border-forest/55 focus:ring-2 focus:ring-forest/15";

export const labelClass =
  "mb-1.5 block text-[13px] font-medium text-ink/60";

export const hintClass = "mt-1.5 text-xs leading-relaxed text-ink/45";

export const cardClass =
  "rounded-xl border border-ink/10 bg-paper";

export const badgeBase =
  "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium";
