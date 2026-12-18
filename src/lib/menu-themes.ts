/**
 * Menu appearance options chosen while creating a restaurant: menu theme,
 * accent colour and the style of the printed table cards / standees. Safe to
 * import from both server and client components.
 */

export const MENU_THEMES = ["classic", "warm", "fresh"] as const;
export type MenuThemeKey = (typeof MENU_THEMES)[number];

export type MenuThemeOption = {
  key: MenuThemeKey;
  label: string;
  description: string;
  background: string;
  surface: string;
  vars: Record<string, string>;
};

export const MENU_THEME_OPTIONS: readonly MenuThemeOption[] = [
  {
    key: "classic",
    label: "Classic",
    description: "Cream paper with forest-green accents.",
    background: "#f2efe8",
    surface: "#fffdf8",
    vars: {},
  },
  {
    key: "warm",
    label: "Warm",
    description: "Soft sand backdrop with ivory cards.",
    background: "#f3e6d2",
    surface: "#fffaf1",
    vars: {
      "--color-cream": "#f3e6d2",
      "--color-paper": "#fffaf1",
      "--color-mist": "#e9dbc5",
      "--color-sand": "#e3d0b0",
    },
  },
  {
    key: "fresh",
    label: "Fresh",
    description: "Light sage tint for daytime cafes.",
    background: "#e9f0e5",
    surface: "#f8fbf4",
    vars: {
      "--color-cream": "#e9f0e5",
      "--color-paper": "#f8fbf4",
      "--color-mist": "#dde8d8",
      "--color-sand": "#d5e2cf",
    },
  },
];

export const ACCENT_COLORS = ["forest", "coral", "brass", "ink"] as const;
export type AccentColorKey = (typeof ACCENT_COLORS)[number];

export type AccentColorOption = {
  key: AccentColorKey;
  label: string;
  description: string;
  swatch: string;
  vars: Record<string, string>;
};

export const ACCENT_COLOR_OPTIONS: readonly AccentColorOption[] = [
  {
    key: "forest",
    label: "Forest",
    description: "Deep green",
    swatch: "#24563f",
    vars: {
      "--color-forest": "#24563f",
      "--color-forest-deep": "#16382b",
    },
  },
  {
    key: "coral",
    label: "Coral",
    description: "Warm terracotta",
    swatch: "#cf4d2b",
    vars: {
      "--color-forest": "#a93c20",
      "--color-forest-deep": "#7f2c17",
    },
  },
  {
    key: "brass",
    label: "Brass",
    description: "Muted gold",
    swatch: "#c9a45c",
    vars: {
      "--color-forest": "#8c6a2f",
      "--color-forest-deep": "#5f461c",
    },
  },
  {
    key: "ink",
    label: "Ink",
    description: "Near black",
    swatch: "#1a231d",
    vars: {
      "--color-forest": "#1a231d",
      "--color-forest-deep": "#111713",
    },
  },
];

export const CARD_STYLES = ["classic", "bold", "minimal"] as const;
export type CardStyleKey = (typeof CARD_STYLES)[number];

export type CardStyleOption = {
  key: CardStyleKey;
  label: string;
  description: string;
};

export const CARD_STYLE_OPTIONS: readonly CardStyleOption[] = [
  {
    key: "classic",
    label: "Classic table card",
    description: "Cream card with a forest badge.",
  },
  {
    key: "bold",
    label: "Bold standee",
    description: "Deep forest card with cream and brass details.",
  },
  {
    key: "minimal",
    label: "Minimal print",
    description: "Clean white card with a thin forest border.",
  },
];

function asRecord(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function normalizeMenuTheme(value: unknown): MenuThemeKey {
  const key = asRecord(value);
  return (MENU_THEMES as readonly string[]).includes(key)
    ? (key as MenuThemeKey)
    : "classic";
}

export function normalizeAccentColor(value: unknown): AccentColorKey {
  const key = asRecord(value);
  return (ACCENT_COLORS as readonly string[]).includes(key)
    ? (key as AccentColorKey)
    : "forest";
}

export function normalizeCardStyle(value: unknown): CardStyleKey {
  const key = asRecord(value);
  return (CARD_STYLES as readonly string[]).includes(key)
    ? (key as CardStyleKey)
    : "classic";
}

export function menuThemeOption(value: unknown): MenuThemeOption {
  const key = normalizeMenuTheme(value);
  return (
    MENU_THEME_OPTIONS.find((option) => option.key === key) ??
    MENU_THEME_OPTIONS[0]
  );
}

export function accentColorOption(value: unknown): AccentColorOption {
  const key = normalizeAccentColor(value);
  return (
    ACCENT_COLOR_OPTIONS.find((option) => option.key === key) ??
    ACCENT_COLOR_OPTIONS[0]
  );
}

export function cardStyleOption(value: unknown): CardStyleOption {
  const key = normalizeCardStyle(value);
  return (
    CARD_STYLE_OPTIONS.find((option) => option.key === key) ??
    CARD_STYLE_OPTIONS[0]
  );
}

/**
 * CSS custom properties that re-skin the customer menu without touching its
 * layout. Returned keys are the palette variables the Tailwind utilities use.
 */
export function menuThemeCssVars(
  theme: unknown,
  accent: unknown,
): Record<string, string> {
  return {
    ...menuThemeOption(theme).vars,
    ...accentColorOption(accent).vars,
  };
}

export type QrCardClassNames = {
  card: string;
  badge: string;
  title: string;
  sub: string;
  meta: string;
};

export function qrCardClasses(style: unknown): QrCardClassNames {
  switch (normalizeCardStyle(style)) {
    case "bold":
      return {
        card: "rounded-xl border border-brass/40 bg-forest-deep p-4 text-cream shadow-lift",
        badge: "rounded-md bg-lime px-2 py-1 font-mono text-[0.72rem] text-forest-deep",
        title: "text-cream",
        sub: "text-cream/60",
        meta: "text-cream/45",
      };
    case "minimal":
      return {
        card: "rounded-xl border border-forest/25 bg-white p-4",
        badge: "rounded-md border border-forest/30 bg-white px-2 py-1 font-mono text-[0.72rem] text-forest",
        title: "text-ink",
        sub: "text-ink/50",
        meta: "text-ink/40",
      };
    default:
      return {
        card: "ticket rounded-xl p-4",
        badge: "rounded-md bg-forest-deep px-2 py-1 font-mono text-[0.72rem] text-cream",
        title: "text-ink",
        sub: "text-ink/45",
        meta: "text-ink/40",
      };
  }
}
