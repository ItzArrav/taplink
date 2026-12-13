export const CARD_RENEWAL_PRICE_INR = 50;
export const CARD_FREE_YEARS = 2;
export const CARD_GRACE_DAYS = 7;

export type CardLicenseState = "free" | "active" | "grace" | "expired";

/**
 * Every new card starts with two years free (the hardware grant). After that
 * the owner can renew for ₹50 per year, with a short grace period.
 */
export function initialCardLicense(now = new Date()) {
  const freeUntil = new Date(now);
  freeUntil.setUTCFullYear(freeUntil.getUTCFullYear() + CARD_FREE_YEARS);
  return {
    licenseStatus: "free",
    freeUntil,
    renewsAt: freeUntil,
  };
}

export function cardLicenseState(
  renewsAt: Date | null | undefined,
  now = new Date(),
): CardLicenseState {
  if (!renewsAt) return "free";
  const renews = renewsAt.getTime();
  if (now.getTime() <= renews) return "free";
  if (now.getTime() <= renews + CARD_GRACE_DAYS * 24 * 60 * 60 * 1000) {
    return "grace";
  }
  return "expired";
}

/** Extend from the current expiry when it is still in the future. */
export function nextRenewalDate(
  currentRenewsAt: Date | null | undefined,
  now = new Date(),
): Date {
  const base =
    currentRenewsAt && currentRenewsAt.getTime() > now.getTime()
      ? currentRenewsAt
      : now;
  const next = new Date(base);
  next.setUTCFullYear(next.getUTCFullYear() + 1);
  return next;
}

export function formatLicenseDate(value: Date | null | undefined): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(value);
}
