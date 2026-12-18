/**
 * Public support and legal details shown on the website. Override through
 * NEXT_PUBLIC_* environment variables at build time when the business
 * registers a legal entity, address or dedicated support number.
 */
export const SUPPORT_EMAIL =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "taplinkqr@gmail.com";

const rawWhatsApp = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP?.trim() || "";
const whatsAppDigits = rawWhatsApp.replace(/\D/g, "");

export const SUPPORT_WHATSAPP =
  whatsAppDigits.length >= 10 ? `+${whatsAppDigits}` : "";

export function supportWhatsAppUrl(message?: string): string | null {
  if (!whatsAppDigits) return null;
  const query = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${whatsAppDigits}${query}`;
}

export const LEGAL_ENTITY =
  process.env.NEXT_PUBLIC_LEGAL_ENTITY?.trim() || "TapLink";

export const LEGAL_ADDRESS =
  process.env.NEXT_PUBLIC_LEGAL_ADDRESS?.trim() || "";
