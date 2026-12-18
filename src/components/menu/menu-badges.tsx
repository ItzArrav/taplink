import { cn } from "@/lib/cn";
import {
  dietaryLabel,
  menuTagLabel,
  normalizeDietary,
  normalizeMenuTags,
  type DietaryValue,
} from "@/lib/menu-details";

const DOT_CLASS: Record<DietaryValue, string> = {
  veg: "bg-forest",
  non_veg: "bg-coral",
  egg: "bg-brass",
};

const BOX_TEXT_CLASS: Record<DietaryValue, string> = {
  veg: "text-forest",
  non_veg: "text-coral",
  egg: "text-brass",
};

const TAG_CLASS: Record<string, string> = {
  bestseller: "border-brass/45 bg-lime/30 text-ink/70",
  chef_special: "border-forest/20 bg-forest/[0.06] text-forest",
  spicy: "border-coral/25 bg-coral/[0.07] text-coral-deep",
  new: "border-forest/20 bg-forest/[0.06] text-forest",
};

/** Veg / non-veg / egg mark shown next to dish names. */
export function DietaryMark({
  dietary,
  size = "md",
  className,
}: {
  dietary: string | null | undefined;
  size?: "sm" | "md";
  className?: string;
}) {
  const value = normalizeDietary(dietary ?? undefined);
  if (!value) return null;
  const label = dietaryLabel(value) ?? value;
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-[3px] border border-current",
        size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4",
        BOX_TEXT_CLASS[value],
        className,
      )}
    >
      <span
        className={cn(
          "rounded-full",
          size === "sm" ? "h-1.5 w-1.5" : "h-2 w-2",
          DOT_CLASS[value],
        )}
      />
    </span>
  );
}

/** Small tag chips (Bestseller, Chef's special, Spicy, New). */
export function MenuTagList({
  tags,
  className,
}: {
  tags: readonly string[] | null | undefined;
  className?: string;
}) {
  const normalized = normalizeMenuTags(tags ?? []);
  if (normalized.length === 0) return null;
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1", className)}>
      {normalized.map((tag) => (
        <span
          key={tag}
          className={cn(
            "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[0.62rem] font-medium leading-none",
            TAG_CLASS[tag] ?? "border-ink/10 bg-cream/70 text-ink/55",
          )}
        >
          {menuTagLabel(tag)}
        </span>
      ))}
    </span>
  );
}
