import "server-only";

import { prisma } from "@/lib/db";
import { getConfiguredBaseUrl } from "@/lib/app-url";
import {
  isEmailDeliveryConfigured,
  sendEmail,
} from "@/lib/notifications";
import { renewalReminderCopy, renewalReminderKind } from "@/lib/billing/renewal-rules";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function runRenewalReminders(now = new Date()) {
  if (!isEmailDeliveryConfigured()) {
    return {
      ok: true as const,
      skipped: "email_not_configured" as const,
      sent: 0,
      failed: 0,
    };
  }

  const windowStart = new Date(now.getTime() - 14 * DAY_MS);
  const windowEnd = new Date(now.getTime() + 31 * DAY_MS);

  const cards = await prisma.card.findMany({
    where: {
      ownerId: { not: null },
      renewsAt: { gte: windowStart, lte: windowEnd },
      status: { not: "disabled" },
    },
    select: {
      id: true,
      code: true,
      renewsAt: true,
      owner: { select: { email: true, deletedAt: true } },
    },
    take: 500,
  });

  const baseUrl = getConfiguredBaseUrl() ?? "https://taplink.app";
  let sent = 0;
  let failed = 0;
  let alreadySent = 0;

  for (const card of cards) {
    if (!card.renewsAt || !card.owner || card.owner.deletedAt) continue;
    const daysUntilExpiry = Math.ceil(
      (card.renewsAt.getTime() - now.getTime()) / DAY_MS,
    );
    const kind = renewalReminderKind(daysUntilExpiry);
    if (!kind) continue;

    const cycleKey = card.renewsAt.toISOString().slice(0, 10);
    try {
      await prisma.cardRenewalReminder.create({
        data: {
          cardId: card.id,
          kind,
          cycleKey,
          recipient: card.owner.email,
        },
      });
    } catch {
      alreadySent += 1;
      continue;
    }

    const link = `${baseUrl.replace(/\/+$/, "")}/renew/${card.code}`;
    const copy = renewalReminderCopy(kind, daysUntilExpiry, link);
    const result = await sendEmail({
      to: card.owner.email,
      subject: copy.subject,
      text: copy.text,
      template: `card_renewal_${kind}`,
      metadata: { cardId: card.id, kind, daysUntilExpiry },
    });

    if (result.status === "sent" || result.status === "logged") {
      sent += 1;
    } else {
      failed += 1;
      await prisma.cardRenewalReminder
        .deleteMany({ where: { cardId: card.id, kind, cycleKey } })
        .catch(() => {});
    }
  }

  return {
    ok: true as const,
    scanned: cards.length,
    sent,
    failed,
    alreadySent,
  };
}
