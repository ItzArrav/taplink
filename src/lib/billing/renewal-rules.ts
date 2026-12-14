export type RenewalReminderKind =
  | "pre_30"
  | "pre_7"
  | "pre_1"
  | "overdue_1"
  | "overdue_3"
  | "overdue_7";

/** Pick the single most relevant reminder bucket for a card's expiry. */
export function renewalReminderKind(
  daysUntilExpiry: number,
): RenewalReminderKind | null {
  if (daysUntilExpiry <= 30 && daysUntilExpiry > 7) return "pre_30";
  if (daysUntilExpiry <= 7 && daysUntilExpiry > 1) return "pre_7";
  if (daysUntilExpiry <= 1 && daysUntilExpiry >= 0) return "pre_1";
  if (daysUntilExpiry < 0 && daysUntilExpiry >= -3) return "overdue_1";
  if (daysUntilExpiry < -3 && daysUntilExpiry >= -7) return "overdue_3";
  if (daysUntilExpiry < -7 && daysUntilExpiry >= -14) return "overdue_7";
  return null;
}

export function renewalReminderCopy(
  kind: RenewalReminderKind,
  daysUntilExpiry: number,
  link: string,
) {
  const dayLabel = `${Math.abs(daysUntilExpiry)} day${
    Math.abs(daysUntilExpiry) === 1 ? "" : "s"
  }`;

  switch (kind) {
    case "pre_30":
      return {
        subject: "Your TapLink card renews in 30 days",
        text: `Your TapLink card is due for renewal in ${dayLabel}. Renew for ₹50/year to keep the same tap working: ${link}`,
      };
    case "pre_7":
      return {
        subject: "Your TapLink card renews in 7 days",
        text: `Your TapLink card renews in ${dayLabel}. Renew for ₹50/year: ${link}`,
      };
    case "pre_1":
      return {
        subject: "Your TapLink card renews tomorrow",
        text: `Your TapLink card renews in ${dayLabel}. Renew for ₹50/year to avoid interruption: ${link}`,
      };
    case "overdue_1":
      return {
        subject: "Your TapLink card renewal is overdue",
        text: `Your TapLink card expired ${dayLabel} ago. You are still in the grace period — renew for ₹50/year: ${link}`,
      };
    case "overdue_3":
      return {
        subject: "Action needed: TapLink card renewal overdue",
        text: `Your TapLink card expired ${dayLabel} ago. Renew for ₹50/year now to keep guests landing on your page: ${link}`,
      };
    case "overdue_7":
      return {
        subject: "Final reminder: TapLink card renewal overdue",
        text: `Your TapLink card expired ${dayLabel} ago and is about to stop working. Renew for ₹50/year: ${link}`,
      };
  }
}
