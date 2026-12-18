import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { initialCardLicense } from "@/lib/billing/card-license";
import type { LinkType, MyCardRow, ScanSeriesPoint } from "@/types/database";

export async function resolveCard(code: string) {
  return prisma.card.findUnique({
    where: { code: code.toLowerCase() },
    select: {
      code: true,
      status: true,
      ownerId: true,
      linkType: true,
      destinationUrl: true,
      renewsAt: true,
      editPin: true,
      qrCategory: true,
    },
  });
}

export async function recordScan(input: {
  code: string;
  userAgent?: string | null;
  country?: string | null;
  deviceType?: string | null;
}) {
  const card = await prisma.card.findFirst({
    where: {
      code: input.code.toLowerCase(),
      status: "active",
    },
    select: { id: true },
  });

  if (!card) return;

  const device =
    input.deviceType &&
    ["mobile", "tablet", "desktop", "bot", "unknown"].includes(input.deviceType)
      ? input.deviceType
      : "unknown";

  const country =
    input.country && /^[A-Za-z]{2}$/.test(input.country)
      ? input.country.toUpperCase()
      : null;

  await prisma.scan.create({
    data: {
      cardId: card.id,
      userAgent: input.userAgent?.slice(0, 512) ?? null,
      country,
      deviceType: device,
    },
  });
}

export async function getMyCards(userId: string): Promise<MyCardRow[]> {
  const cards = await prisma.card.findMany({
    where: { ownerId: userId },
    orderBy: { createdAt: "desc" },
    include: {
      scans: {
        select: {
          scannedAt: true,
          deviceType: true,
        },
      },
    },
  });

  return cards.map((card) => {
    const now = Date.now();
    const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;

    const scanTotal = card.scans.length;
    const scanLast30Days = card.scans.filter(
      (scan) => scan.scannedAt.getTime() >= thirtyDaysAgo,
    ).length;

    return {
      id: card.id,
      code: card.code,
      card_number: card.cardNumber,
      status: card.status as MyCardRow["status"],
      link_type: (card.linkType ?? null) as LinkType | null,
      destination_url: card.destinationUrl,
      label: card.label,
      vcard_data: card.vcardData ?? null,
      hub_data: card.hubData ?? null,
      created_at: card.createdAt.toISOString(),
      scan_total: scanTotal,
      scan_last_30_days: scanLast30Days,
      mobile_scans: card.scans.filter((scan) => scan.deviceType === "mobile").length,
      tablet_scans: card.scans.filter((scan) => scan.deviceType === "tablet").length,
      desktop_scans: card.scans.filter((scan) => scan.deviceType === "desktop").length,
      bot_scans: card.scans.filter((scan) => scan.deviceType === "bot").length,
      unknown_scans: card.scans.filter((scan) => scan.deviceType === "unknown").length,
    };
  });
}

export async function getMyScanSeries(
  userId: string,
  days = 30,
): Promise<ScanSeriesPoint[]> {
  const cardIds = await prisma.card.findMany({
    where: { ownerId: userId },
    select: { id: true },
  });

  if (cardIds.length === 0) return [];

  const ids = cardIds.map((card) => card.id);
  const clampedDays = Math.min(Math.max(days, 7), 90);

  const rows = await prisma.$queryRaw<Array<{ day: Date; scan_count: number }>>(
    Prisma.sql`
      select
        d::date as day,
        count(s.id)::int as "scan_count"
      from generate_series(
        current_date - (${clampedDays - 1}::int),
        current_date,
        interval '1 day'
      ) d
      left join scans s
        on s.scanned_at >= d::date
        and s.scanned_at < d::date + interval '1 day'
        and s.card_id in (${Prisma.join(
          ids.map((id) => Prisma.sql`${id}::uuid`),
        )})
      group by d::date
      order by d::date;
    `,
  );

  // Prisma raw queries return `date` columns as Date objects; the row type
  // promises plain YYYY-MM-DD strings, so normalize before returning.
  return rows.map((row) => ({
    day: row.day.toISOString().slice(0, 10),
    scan_count: Number(row.scan_count),
  }));
}

export type ClaimCardResult =
  | { ok: true; cardId: string }
  | { ok: true; alreadyOwned: true; cardId: string }
  | { ok: false; error: "not_found" | "already_claimed" | "disabled" | "not_available" };

export async function claimCard(
  userId: string,
  code: string,
): Promise<ClaimCardResult> {
  const card = await prisma.card.findUnique({
    where: { code: code.toLowerCase() },
  });

  if (!card) return { ok: false, error: "not_found" };

  if (card.ownerId === userId) {
    return { ok: true, alreadyOwned: true, cardId: card.id };
  }

  if (card.ownerId) return { ok: false, error: "already_claimed" };
  if (card.status === "disabled") return { ok: false, error: "disabled" };
  if (card.status !== "unassigned") {
    return { ok: false, error: "not_available" };
  }

  const updated = await prisma.card.update({
    where: { id: card.id },
    data: {
      ownerId: userId,
      status: "active",
      linkType: null,
      destinationUrl: null,
      label: null,
      ...initialCardLicense(),
    },
    select: { id: true },
  });

  return { ok: true, cardId: updated.id };
}

export type SetCardResult =
  | { ok: true }
  | { ok: false; error: string };

export async function setMyCard(input: {
  userId: string;
  cardId: string;
  linkType: LinkType;
  destinationUrl: string;
  label?: string | null;
  vcardData?: unknown | null;
  hubData?: unknown | null;
}): Promise<SetCardResult> {
  const card = await prisma.card.findUnique({
    where: { id: input.cardId },
  });

  if (!card) return { ok: false, error: "Card not found" };
  if (card.ownerId !== input.userId) {
    return { ok: false, error: "This card does not belong to you" };
  }
  if (card.status === "disabled") {
    return { ok: false, error: "This card is disabled" };
  }

  await prisma.card.update({
    where: { id: input.cardId },
    data: {
      linkType: input.linkType,
      destinationUrl: input.destinationUrl || null,
      label: input.label ?? null,
      vcardData:
        input.linkType === "vcard" && input.vcardData
          ? (input.vcardData as Prisma.InputJsonValue)
          : Prisma.DbNull,
      hubData:
        input.linkType === "hub" && input.hubData
          ? (input.hubData as Prisma.InputJsonValue)
          : Prisma.DbNull,
      status: "active",
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: input.userId,
      action: "card.destination_changed",
      entityType: "card",
      entityId: input.cardId,
      metadata: {
        from: {
          linkType: card.linkType,
          destinationUrl: card.destinationUrl,
          label: card.label,
        },
        to: {
          linkType: input.linkType,
          destinationUrl: input.destinationUrl || null,
          label: input.label ?? null,
        },
      },
    },
  });

  return { ok: true };
}
