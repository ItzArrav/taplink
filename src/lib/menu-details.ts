/**
 * Shared menu item details: veg / non-veg / egg marks and small tags.
 * Safe to import from both server code and client components.
 */

export const DIETARY_VALUES = ["veg", "non_veg", "egg"] as const;
export type DietaryValue = (typeof DIETARY_VALUES)[number];

export const MENU_TAG_VALUES = [
  "bestseller",
  "chef_special",
  "spicy",
  "new",
] as const;
export type MenuTag = (typeof MENU_TAG_VALUES)[number];

export const DIETARY_OPTIONS: ReadonlyArray<{
  value: DietaryValue;
  label: string;
}> = [
  { value: "veg", label: "Veg" },
  { value: "non_veg", label: "Non-veg" },
  { value: "egg", label: "Egg" },
];

export const MENU_TAG_OPTIONS: ReadonlyArray<{
  value: MenuTag;
  label: string;
}> = [
  { value: "bestseller", label: "Bestseller" },
  { value: "chef_special", label: "Chef's special" },
  { value: "spicy", label: "Spicy" },
  { value: "new", label: "New" },
];

const DIETARY_ALIASES: Record<string, DietaryValue> = {
  veg: "veg",
  veggie: "veg",
  vegetarian: "veg",
  vegan: "veg",
  pure_veg: "veg",
  non_veg: "non_veg",
  nonveg: "non_veg",
  non_vegetarian: "non_veg",
  nonvegetarian: "non_veg",
  meat: "non_veg",
  egg: "egg",
  eggs: "egg",
  eggetarian: "egg",
  eggitarian: "egg",
};

const TAG_ALIASES: Record<string, MenuTag> = {
  bestseller: "bestseller",
  best_seller: "bestseller",
  best_selling: "bestseller",
  popular: "bestseller",
  must_try: "bestseller",
  top_seller: "bestseller",
  favorite: "bestseller",
  favourite: "bestseller",
  chef_special: "chef_special",
  chefs_special: "chef_special",
  chef_s: "chef_special",
  chef_recommended: "chef_special",
  chef_recommendation: "chef_special",
  special: "chef_special",
  signature: "chef_special",
  signature_dish: "chef_special",
  house_special: "chef_special",
  recommended: "chef_special",
  spicy: "spicy",
  hot: "spicy",
  extra_spicy: "spicy",
  spicy_hot: "spicy",
  new: "new",
  new_arrival: "new",
  new_launch: "new",
  newly_added: "new",
  latest: "new",
};

function phraseKey(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function normalizeDietary(value: unknown): DietaryValue | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return DIETARY_ALIASES[phraseKey(trimmed)] ?? null;
}

export function normalizeMenuTags(value: unknown): MenuTag[] {
  const entries: unknown[] = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[,|]/)
      : [];
  const tags: MenuTag[] = [];
  for (const entry of entries) {
    if (typeof entry !== "string") continue;
    const tag = TAG_ALIASES[phraseKey(entry)];
    if (tag && !tags.includes(tag)) tags.push(tag);
    if (tags.length >= MENU_TAG_VALUES.length) break;
  }
  return tags;
}

export function dietaryLabel(
  value: string | null | undefined,
): string | null {
  const normalized = normalizeDietary(value ?? undefined);
  if (!normalized) return null;
  return DIETARY_OPTIONS.find((option) => option.value === normalized)?.label ?? null;
}

export function menuTagLabel(value: string): string {
  const normalized = normalizeMenuTags(value)[0];
  if (!normalized) return value;
  return (
    MENU_TAG_OPTIONS.find((option) => option.value === normalized)?.label ?? value
  );
}

const EGG_HINT_RE =
  /\b(egg|eggs|omelette|omelet|anda|bhurji|frittata|shakshuka)\b/i;
const MEAT_HINT_RE =
  /\b(chicken|mutton|lamb|goat|beef|pork|fish|prawn|prawns|shrimp|crab|lobster|squid|calamari|sausage|bacon|ham|meat|keema|kheema|murgh|murg|pomfret|surmai|rohu|bangda|mackerel|sardine|tuna|salmon|duck|turkey|quail|rabbit|venison)\b/i;
const VEG_HINT_RE =
  /\b(veg|veggie|vegetarian|paneer|panir|dal|daal|aloo|potato|gobi|gobhi|cauliflower|palak|spinach|chana|chole|chhole|channa|rajma|mushroom|tofu|soya|soy|bhindi|okra|corn|baingan|brinjal|kadhi|dosa|idli|uttapam|vada|samosa|pakora|pakoda|naan|kulcha|roti|paratha|parantha|puri|poori|pulao|pulav|raita|salad|gulab jamun|jalebi|ladoo|laddu|kheer|halwa|rasmalai|barfi|chai|coffee|tea|lassi|milkshake|shake|soda|mocktail|kulfi|ice cream|falooda|pav bhaji|bhel|pani puri|chaat|dahi|thali)\b/i;

/**
 * Best-effort veg / non-veg / egg guess from a dish name. Used only as an
 * editable default; the dish editor and AI scan remain the source of truth.
 */
export function inferDietaryFromName(name: string): DietaryValue | null {
  const value = name.trim();
  if (!value) return null;
  if (EGG_HINT_RE.test(value)) return "egg";
  if (MEAT_HINT_RE.test(value)) return "non_veg";
  if (VEG_HINT_RE.test(value)) return "veg";
  return null;
}
