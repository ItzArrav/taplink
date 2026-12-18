import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import {
  buildWhatsAppUrl,
  LinkInputError,
  normalizeWhatsAppPhone,
  resolveGoogleReviewDestination,
} from "@/lib/links";
import { normalizeHttpUrl } from "@/lib/urls";
import { assertDestinationSafe } from "@/lib/link-safety";
import { getRequestBaseUrl } from "@/lib/app-url";
import { secureCookies } from "@/lib/cookie-security";
import {
  displayQrCode,
  getDynamicQrCategory,
  parseQrCodeNumber,
  type DynamicQrCategoryKey,
} from "@/lib/qr-suite";

const TEL_RE = /^tel:\+?[0-9]{7,15}$/;

/**
 * Normalizes a destination for a dynamic QR card. Returns null when blank.
 */
export async function normalizeDynamicQrDestination(
  categoryKey: DynamicQrCategoryKey,
  rawValue: string | null | undefined,
): Promise<string | null> {
  const category = getDynamicQrCategory(categoryKey);
  if (!category) throw new LinkInputError("Unknown QR category.");

  const input = (rawValue ?? "").trim();
  if (!input) return null;

  if (category.inputMode === "whatsapp") {
    const urlMatch = input.match(
      /^(?:https?:\/\/)?(?:www\.)?(?:wa\.me|api\.whatsapp\.com)\/(?:send\?phone=)?\+?(\d{7,15})/i,
    );
    const phone = urlMatch ? normalizeWhatsAppPhone(urlMatch[1]) : normalizeWhatsAppPhone(input);
    if (!phone) {
      throw new LinkInputError(
        "Enter a WhatsApp number with country code (7–15 digits) or a wa.me link.",
      );
    }
    return buildWhatsAppUrl(phone);
  }

  if (category.inputMode === "google_review") {
    try {
      return resolveGoogleReviewDestination(input);
    } catch {
      throw new LinkInputError(
        "Enter a valid Google review link, Google Maps link or Place ID.",
      );
    }
  }

  if (category.inputMode === "tel") {
    const digits = input.replace(/[^\d]/g, "");
    if (digits.length < 7 || digits.length > 15) {
      throw new LinkInputError("Enter a valid phone number with country code.");
    }
    return `tel:+${digits}`;
  }

  const normalized = normalizeHttpUrl(input);
  if (!normalized) {
    throw new LinkInputError(
      "Enter a valid http(s) URL. For safety, only web links are allowed.",
    );
  }
  await assertDestinationSafe(normalized);
  return normalized;
}

export function isTelDestination(value: string | null | undefined) {
  return Boolean(value && TEL_RE.test(value));
}

export function buildQrShortUrl(baseUrl: string, code: string) {
  const trimmed = baseUrl.replace(/\/+$/, "");
  return `${trimmed}/c/${code.toLowerCase()}`;
}

/* ------------------------------------------------------------------ */
/* End-user PIN edit unlock cookie                                     */
/* ------------------------------------------------------------------ */

export const QR_EDIT_TTL_SECONDS = 30 * 60;

function qrEditKey() {
  const raw = process.env.TOTP_ENCRYPTION_KEY?.trim();
  if (!raw) return null;
  return createHash("sha256")
    .update(`taplink-qr-edit:${raw}`, "utf8")
    .digest();
}

function cookieName(code: string) {
  return `tl_qr_edit_${code.toLowerCase()}`;
}

function signPayload(cardId: string, expires: number, key: Buffer) {
  return createHmac("sha256", key)
    .update(`${cardId}.${expires}`, "utf8")
    .digest("base64url");
}

export async function setQrEditUnlock(code: string, cardId: string) {
  const key = qrEditKey();
  if (!key) return false;
  const expires = Math.floor(Date.now() / 1000) + QR_EDIT_TTL_SECONDS;
  const token = `${expires}.${signPayload(cardId, expires, key)}`;
  const store = await cookies();
  store.set(cookieName(code), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: await secureCookies(),
    path: `/c/${code.toLowerCase()}`,
    maxAge: QR_EDIT_TTL_SECONDS,
  });
  return true;
}

export async function isQrEditUnlocked(code: string, cardId: string) {
  const key = qrEditKey();
  if (!key) return false;
  const store = await cookies();
  const value = store.get(cookieName(code))?.value;
  if (!value) return false;
  const [expiresRaw, signature] = value.split(".");
  const expires = Number(expiresRaw);
  if (!Number.isFinite(expires) || expires * 1000 <= Date.now() || !signature) {
    return false;
  }
  const expected = signPayload(cardId, expires, key);
  const left = Buffer.from(signature, "utf8");
  const right = Buffer.from(expected, "utf8");
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    return false;
  }
  return true;
}

export function safePinEqual(expected: string, provided: string) {
  const left = Buffer.from(expected, "utf8");
  const right = Buffer.from(provided, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export { displayQrCode, getDynamicQrCategory, parseQrCodeNumber };
export { getRequestBaseUrl };
