import { normalizeHttpUrl } from "@/lib/urls";

export const LINK_TYPES = [
  "google_review",
  "whatsapp",
  "instagram",
  "menu",
  "vcard",
  "hub",
  "custom",
] as const;

/** Types that redirect to an external URL; used by admin tooling. */
export const REDIRECT_LINK_TYPES = [
  "google_review",
  "whatsapp",
  "instagram",
  "menu",
  "custom",
] as const;

export type LinkType = (typeof LINK_TYPES)[number];

export const LINK_TYPE_META: Record<
  LinkType,
  {
    label: string;
    shortLabel: string;
    description: string;
    hint: string;
    placeholder: string;
  }
> = {
  google_review: {
    label: "Google Review",
    shortLabel: "Review",
    description: "Turn a happy tap into a five-star Google review.",
    hint: "Paste a Google review link (g.page/...), a Google Maps link, or a Place ID (ChIJ...).",
    placeholder: "https://g.page/r/.../review or ChIJ...",
  },
  whatsapp: {
    label: "WhatsApp",
    shortLabel: "WhatsApp",
    description: "Start a chat with a pre-filled message.",
    hint: "Include the country code. Letters and punctuation are fine.",
    placeholder: "+1 415 555 0132",
  },
  instagram: {
    label: "Instagram",
    shortLabel: "Instagram",
    description: "Send visitors straight to your latest work.",
    hint: "Your username, with or without the @.",
    placeholder: "cafelumen",
  },
  menu: {
    label: "Menu or PDF",
    shortLabel: "Menu",
    description: "Link to a menu page, PDF, or ordering site.",
    hint: "Use a full http(s) link to the menu or PDF.",
    placeholder: "https://cafelumen.com/menu.pdf",
  },
  vcard: {
    label: "Contact card",
    shortLabel: "vCard",
    description: "A tap-to-save contact card with call and email buttons.",
    hint: "Add a name and at least one way to reach you.",
    placeholder: "Aarav Sharma",
  },
  hub: {
    label: "Social hub",
    shortLabel: "Hub",
    description: "One page for every social profile and link.",
    hint: "Add up to 12 links. Each opens in a new tab.",
    placeholder: "https://instagram.com/cafelumen",
  },
  custom: {
    label: "Custom URL",
    shortLabel: "Link",
    description: "Anywhere else you want the tap to go.",
    hint: "Use a full http(s) link.",
    placeholder: "https://cafelumen.com/book",
  },
};

const PLACE_ID_RE = /^[A-Za-z0-9_-]{10,255}$/;
const WHATSAPP_PHONE_RE = /^\d{7,15}$/;
const INSTAGRAM_USERNAME_RE = /^[A-Za-z0-9._]{1,30}$/;

export class LinkInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LinkInputError";
  }
}

/**
 * Accepts a bare Place ID or a Google Maps URL. Returns null when no Place ID
 * can be found (for example a shortened maps.app.goo.gl link).
 */
export function extractGooglePlaceId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (PLACE_ID_RE.test(trimmed)) return trimmed;

  let url: URL;
  try {
    url = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
  } catch {
    return findPlaceIdInText(trimmed);
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const isGoogle =
    host === "google.com" ||
    host === "maps.google.com" ||
    host === "maps.app.goo.gl" ||
    host === "goo.gl" ||
    /(^|\.)google\.[a-z.]+$/.test(host);

  if (!isGoogle) return null;

  for (const key of ["place_id", "query_place_id", "placeid"]) {
    const value = url.searchParams.get(key);
    if (value && PLACE_ID_RE.test(value)) return value;
  }

  let decoded = url.href;
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Keep the original if it contains malformed percent encoding.
  }

  return findPlaceIdInText(decoded);
}

function findPlaceIdInText(text: string): string | null {
  const explicit = text.match(
    /(?:place_id[:=]|placeid=)([A-Za-z0-9_-]{10,})/i,
  );
  if (explicit?.[1]) return explicit[1];

  const chij = text.match(/\b(ChI[A-Za-z0-9_-]{10,})\b/);
  return chij?.[1] ?? null;
}

export function buildGoogleReviewUrl(placeId: string): string {
  if (!PLACE_ID_RE.test(placeId)) {
    throw new LinkInputError(
      "That doesn't look like a Google Place ID. Copy it from Google's Place ID Finder.",
    );
  }
  return `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}`;
}

function normalizeDirectHttpDestination(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const direct = normalizeHttpUrl(trimmed);
  if (direct) return direct;

  // Do not try to repair explicit unsafe/malformed schemes.
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return null;

  // Accept a bare Google/Maps host like g.page/r/... without making relative
  // paths look like hostnames.
  if (!/^[^\s/?#]+\.[^\s/?#]+/.test(trimmed)) return null;

  return normalizeHttpUrl(`https://${trimmed}`);
}

/**
 * Resolve a Google Review setup field to the URL that should be stored.
 * Direct http(s) review/Maps links are kept (normalized), while a Place ID is
 * converted to Google's official write-review URL.
 */
export function resolveGoogleReviewDestination(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new LinkInputError(
      "Paste a Google review link, Google Maps link, or Place ID (ChIJ...).",
    );
  }

  const placeId = extractGooglePlaceId(trimmed);
  if (placeId) return buildGoogleReviewUrl(placeId);

  const direct = normalizeDirectHttpDestination(trimmed);
  if (direct) return direct;

  throw new LinkInputError(
    "Enter a valid Google review link (https://g.page/...), Google Maps link, or Place ID (ChIJ...). Only http(s) links are allowed.",
  );
}

export function normalizeWhatsAppPhone(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  return WHATSAPP_PHONE_RE.test(digits) ? digits : null;
}

export function buildWhatsAppUrl(phone: string, message?: string): string {
  const normalized = normalizeWhatsAppPhone(phone);
  if (!normalized) {
    throw new LinkInputError(
      "Enter a valid phone number with country code (7–15 digits).",
    );
  }
  const url = new URL(`https://wa.me/${normalized}`);
  const trimmedMessage = message?.trim();
  if (trimmedMessage) {
    url.searchParams.set("text", trimmedMessage.slice(0, 1000));
  }
  return url.toString();
}

export function normalizeInstagramUsername(input: string): string | null {
  let candidate = input.trim().replace(/^@+/, "");

  try {
    if (/^(https?:\/\/)?(www\.)?instagram\.com\//i.test(input.trim())) {
      const url = new URL(
        /^https?:\/\//i.test(input.trim())
          ? input.trim()
          : `https://${input.trim()}`,
      );
      candidate = url.pathname.split("/").filter(Boolean)[0] ?? "";
    }
  } catch {
    // Fall back to treating the input as a username.
  }

  return INSTAGRAM_USERNAME_RE.test(candidate) ? candidate.toLowerCase() : null;
}

export function buildInstagramUrl(username: string): string {
  const normalized = normalizeInstagramUsername(username);
  if (!normalized) {
    throw new LinkInputError(
      "Enter a valid Instagram username (letters, numbers, dots and underscores).",
    );
  }
  return `https://instagram.com/${normalized}`;
}

export type CardLinkInput =
  | { linkType: "google_review"; placeIdOrUrl: string }
  | { linkType: "whatsapp"; phone: string; message?: string }
  | { linkType: "instagram"; username: string }
  | { linkType: "menu"; url: string }
  | {
      linkType: "vcard";
      name: string;
      title?: string;
      company?: string;
      phone?: string;
      email?: string;
      website?: string;
      address?: string;
    }
  | {
      linkType: "hub";
      title: string;
      links: Array<{ label: string; url: string }>;
    }
  | { linkType: "custom"; url: string };

export function buildCardDestination(input: CardLinkInput): {
  linkType: LinkType;
  destinationUrl: string;
} {
  switch (input.linkType) {
    case "google_review":
      return {
        linkType: "google_review",
        destinationUrl: resolveGoogleReviewDestination(input.placeIdOrUrl),
      };
    case "whatsapp":
      return {
        linkType: "whatsapp",
        destinationUrl: buildWhatsAppUrl(input.phone, input.message),
      };
    case "instagram":
      return {
        linkType: "instagram",
        destinationUrl: buildInstagramUrl(input.username),
      };
    case "menu":
    case "custom": {
      const normalized = normalizeHttpUrl(input.url);
      if (!normalized) {
        throw new LinkInputError(
          "Enter a valid http(s) URL. For safety, only web links are allowed.",
        );
      }
      return {
        linkType: input.linkType,
        destinationUrl: normalized,
      };
    }
    case "vcard": {
      if (!input.name.trim()) {
        throw new LinkInputError("Add the name that should appear on the card.");
      }
      return { linkType: "vcard", destinationUrl: "" };
    }
    case "hub": {
      if (!input.title.trim()) {
        throw new LinkInputError("Add a title for the social hub page.");
      }
      if (input.links.length === 0) {
        throw new LinkInputError("Add at least one link to the hub.");
      }
      return { linkType: "hub", destinationUrl: "" };
    }
  }
}

export function parseWhatsAppDestination(url: string): {
  phone: string;
  message: string;
} {
  try {
    const parsed = new URL(url);
    const digits = parsed.pathname.replace(/\D/g, "");
    return {
      phone: digits,
      message: parsed.searchParams.get("text") ?? "",
    };
  } catch {
    return { phone: "", message: "" };
  }
}

export function parseInstagramDestination(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.pathname.split("/").filter(Boolean)[0] ?? "";
  } catch {
    return "";
  }
}

export function getDestinationPreview(
  linkType: LinkType | null,
  destinationUrl: string | null,
): string | null {
  if (linkType === "vcard") return "TapLink contact card";
  if (linkType === "hub") return "TapLink social hub";
  if (!destinationUrl) return null;
  if (linkType === "google_review") {
    const placeId = extractGooglePlaceId(destinationUrl);
    return placeId
      ? `Review page for place ${placeId.slice(0, 10)}…`
      : destinationUrl;
  }
  return destinationUrl;
}
