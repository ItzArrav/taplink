/** Card numbers are displayed with at least three digits (001, 521, 1000). */
export function formatCardNumber(value: number): string {
  return String(Math.max(0, Math.trunc(value))).padStart(3, "0");
}

/**
 * QR artwork shows numbers only. Legacy cards are backfilled with numbers so
 * no alphanumeric card code is ever printed beneath the QR matrix.
 */
export function cardDisplayNumber(cardNumber: number | null | undefined): string {
  return cardNumber == null ? "" : formatCardNumber(cardNumber);
}
