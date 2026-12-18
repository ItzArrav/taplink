export const DYNAMIC_QR_CATEGORIES = [
  {
    key: "whatsapp",
    label: "WhatsApp",
    prefix: "W",
    linkType: "whatsapp",
    description:
      "Sequential WhatsApp QR codes for counters and tables, with a dynamic chat target and edit PIN.",
    inputLabel: "Default WhatsApp number or link (optional, editable later)",
    placeholder: "e.g. 919876543210 or https://wa.me/919876543210",
    inputMode: "whatsapp",
  },
  {
    key: "review",
    label: "Google Review",
    prefix: "GR",
    linkType: "google_review",
    description:
      "Sequential Google Review QR codes for counters and stands.",
    inputLabel: "Default Google review link or Place ID (optional)",
    placeholder: "https://g.page/r/.../review or ChIJ...",
    inputMode: "google_review",
  },
  {
    key: "contact",
    label: "Contact",
    prefix: "C",
    linkType: "custom",
    description:
      "Sequential contact QR codes for instant calls and front desks.",
    inputLabel: "Default phone number (optional, editable later)",
    placeholder: "+91 98765 43210",
    inputMode: "tel",
  },
  {
    key: "vcard",
    label: "Virtual Card",
    prefix: "VC",
    linkType: "custom",
    description: "Sequential virtual card QR codes for digital business cards.",
    inputLabel: "Default destination URL (optional, editable later)",
    placeholder: "https://your-card-link.example",
    inputMode: "url",
  },
  {
    key: "social",
    label: "Social Links",
    prefix: "SL",
    linkType: "custom",
    description: "Sequential social link QR codes for profiles and campaigns.",
    inputLabel: "Default destination URL (optional, editable later)",
    placeholder: "https://instagram.com/yourcafe",
    inputMode: "url",
  },
  {
    key: "allinone",
    label: "All-in-One Links",
    prefix: "BIO",
    linkType: "custom",
    description: "Sequential all-in-one link QR codes that combine multiple links.",
    inputLabel: "Default destination URL (optional, editable later)",
    placeholder: "https://your-link-page.example",
    inputMode: "url",
  },
] as const;

export type DynamicQrCategory = (typeof DYNAMIC_QR_CATEGORIES)[number];
export type DynamicQrCategoryKey = DynamicQrCategory["key"];

export const DYNAMIC_QR_CODE_RE = /^(?:w|gr|c|vc|sl|bio)\d{1,6}$/;

export function isDynamicQrCategory(
  value: unknown,
): value is DynamicQrCategoryKey {
  return DYNAMIC_QR_CATEGORIES.some((category) => category.key === value);
}

export function getDynamicQrCategory(
  key: string | null | undefined,
): DynamicQrCategory | null {
  return (
    DYNAMIC_QR_CATEGORIES.find((category) => category.key === key) ?? null
  );
}

/** Card codes are stored lowercase; show the sequential pair in capitals. */
export function displayQrCode(code: string) {
  return code.toUpperCase();
}

export function parseQrCodeNumber(categoryKey: string, code: string) {
  const category = getDynamicQrCategory(categoryKey);
  if (!category) return 0;
  const match = code
    .toLowerCase()
    .match(new RegExp(`^${category.prefix.toLowerCase()}(\\d+)$`));
  return match ? Number(match[1]) : 0;
}
