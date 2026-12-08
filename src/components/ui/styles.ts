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
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition duration-150 active:scale-[0.96] motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent] disabled:pointer-events-none disabled:opacity-55";

const variants: Record<Variant, string> = {
  primary:
    "bg-ink text-cream shadow-[0_8px_22px_-12px_rgba(24,36,28,0.65)] hover:bg-forest-deep",
  accent:
    "bg-coral text-white shadow-[0_8px_22px_-12px_rgba(240,88,50,0.7)] hover:bg-coral-deep",
  secondary:
    "border border-ink/15 bg-white/60 text-ink hover:border-ink/25 hover:bg-white",
  ghost: "text-ink/65 hover:bg-ink/5 hover:text-ink",
  lime: "bg-lime text-forest-deep hover:bg-[#d6e774]",
  danger:
    "border border-coral/25 bg-coral/5 text-coral-deep hover:border-coral/40 hover:bg-coral/10",
  "dark-outline":
    "border border-cream/20 text-cream hover:border-cream/35 hover:bg-cream/10",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-5 text-sm",
  lg: "h-13 px-7 text-[0.95rem]",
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
  "w-full rounded-2xl border border-ink/15 bg-white/75 px-4 py-3 text-[0.95rem] text-ink placeholder:text-ink/30 shadow-sm outline-none transition focus:border-forest/55 focus:bg-white focus:ring-4 focus:ring-forest/10";

export const selectClass =
  "w-full appearance-none rounded-2xl border border-ink/15 bg-white/75 px-4 py-3 pr-10 text-[0.95rem] text-ink shadow-sm outline-none transition focus:border-forest/55 focus:bg-white focus:ring-4 focus:ring-forest/10";

export const textareaClass =
  "w-full resize-none rounded-2xl border border-ink/15 bg-white/75 px-4 py-3 text-[0.95rem] text-ink placeholder:text-ink/30 shadow-sm outline-none transition focus:border-forest/55 focus:bg-white focus:ring-4 focus:ring-forest/10";

export const labelClass =
  "mb-2 block text-[0.7rem] font-bold uppercase tracking-[0.14em] text-ink/55";

export const hintClass = "mt-2 text-xs leading-relaxed text-ink/45";

export const cardClass =
  "rounded-3xl border border-ink/10 bg-paper/90 shadow-[0_18px_50px_-34px_rgba(24,36,28,0.4)]";

export const badgeBase =
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.68rem] font-bold uppercase tracking-[0.09em]";
