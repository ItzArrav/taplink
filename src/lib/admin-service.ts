import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { formatCardNumber } from "@/lib/card-number";
import { initialCardLicense } from "@/lib/billing/card-license";
import type {
  AdminCardDetailRow,
  AdminCardRow,
  AdminOverviewData,
  CardRow,
  DeviceType,
  LinkType,
} from "@/types/database";

export class CardGenerationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CardGenerationError";
  }
}

export async function adminOverview(): Promise<AdminOverviewData> {
  const [
    totalScans,
    scansLast30Days,
    scansToday,
    totalCards,
    unassignedCards,
    activeCards,
    disabledCards,
    devices,
    seriesRows,
    topCards,
  ] = await Promise.all([
    prisma.scan.count(),
    prisma.scan.count({
      where: { scannedAt: { gte: new Date(Date.now() - 30 * 86400_000) } },
    }),
    prisma.scan.count({
      where: { scannedAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } },
    }),
    prisma.card.count(),
    prisma.card.count({ where: { status: "unassigned" } }),
    prisma.card.count({ where: { status: "active" } }),
    prisma.card.count({ where: { status: "disabled" } }),
    prisma.scan.groupBy({
      by: ["deviceType"],
      _count: { _all: true },
    }),
    prisma.$queryRaw<Array<{ day: Date; scan_count: number }>>(
      Prisma.sql`
        select
          d::date as day,
          count(s.id)::int as scan_count
        from generate_series(
          current_date - interval '29 days',
          current_date,
          interval '1 day'
        ) d
        left join scans s
          on s.scanned_at >= d::date
          and s.scanned_at < d::date + interval '1 day'
        group by d::date
        order by d::date;
      `,
    ),
    prisma.$queryRaw<
      Array<{ id: string; code: string; label: string | null; scan_count: number }>
    >(Prisma.sql`
      select
        c.id,
        c.code,
        c.label,
        count(s.id)::int as scan_count
      from cards c
      join scans s on s.card_id = c.id
      group by c.id, c.code, c.label
      order by scan_count desc
      limit 5;
    `),
  ]);

  const devicesMap: Partial<Record<DeviceType, number>> = {};
  for (const device of devices) {
    devicesMap[device.deviceType as DeviceType] = device._count._all;
  }

  return {
    total_scans: totalScans,
    scans_last_30_days: scansLast30Days,
    scans_today: scansToday,
    total_cards: totalCards,
    unassigned_cards: unassignedCards,
    active_cards: activeCards,
    disabled_cards: disabledCards,
    devices: devicesMap,
    series: seriesRows.map((row) => ({
      day: new Date(row.day).toISOString().slice(0, 10),
      count: Number(row.scan_count),
    })),
    top_cards: topCards,
  };
}

export async function adminCards(input: {
  search?: string | null;
  status?: string | null;
  limit?: number;
  offset?: number;
}): Promise<{ rows: AdminCardRow[]; total: number }> {
  const search = input.search?.trim() ?? null;
  const status = input.status ?? null;
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 5000);
  const offset = Math.max(input.offset ?? 0, 0);

  const where: Prisma.CardWhereInput = {
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { code: { contains: search, mode: "insensitive" } },
            { label: { contains: search, mode: "insensitive" } },
            {
              owner: {
                email: { contains: search, mode: "insensitive" },
              },
            },
          ],
        }
      : {}),
  };

  const [cards, total] = await Promise.all([
    prisma.card.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
      include: {
        owner: { select: { email: true } },
        scans: {
          select: { scannedAt: true },
        },
      },
    }),
    prisma.card.count({ where }),
  ]);

  const rows: AdminCardRow[] = cards.map((card) => {
    const thirtyDaysAgo = Date.now() - 30 * 86400_000;

    return {
      id: card.id,
      code: card.code,
      card_number: card.cardNumber,
      status: card.status as AdminCardRow["status"],
      link_type: (card.linkType ?? null) as LinkType | null,
      destination_url: card.destinationUrl,
      label: card.label,
      created_at: card.createdAt.toISOString(),
      owner_id: card.ownerId,
      owner_email: card.owner?.email ?? null,
      scan_total: card.scans.length,
      scan_last_30_days: card.scans.filter(
        (scan) => scan.scannedAt.getTime() >= thirtyDaysAgo,
      ).length,
      total_count: total,
    };
  });

  return { rows, total };
}

export async function adminCard(cardId: string): Promise<AdminCardDetailRow | null> {
  const card = await prisma.card.findUnique({
    where: { id: cardId },
    include: {
      owner: { select: { email: true } },
      scans: {
        select: {
          deviceType: true,
          scannedAt: true,
        },
      },
    },
  });

  if (!card) return null;

  const thirtyDaysAgo = Date.now() - 30 * 86400_000;

  return {
    id: card.id,
    code: card.code,
    card_number: card.cardNumber,
    status: card.status as AdminCardDetailRow["status"],
    link_type: (card.linkType ?? null) as LinkType | null,
    destination_url: card.destinationUrl,
    label: card.label,
    created_at: card.createdAt.toISOString(),
    updated_at: card.updatedAt.toISOString(),
    owner_id: card.ownerId,
    owner_email: card.owner?.email ?? null,
    scan_total: card.scans.length,
    scan_last_30_days: card.scans.filter(
      (scan) => scan.scannedAt.getTime() >= thirtyDaysAgo,
    ).length,
    mobile_scans: card.scans.filter((scan) => scan.deviceType === "mobile").length,
    tablet_scans: card.scans.filter((scan) => scan.deviceType === "tablet").length,
    desktop_scans: card.scans.filter((scan) => scan.deviceType === "desktop").length,
    bot_scans: card.scans.filter((scan) => scan.deviceType === "bot").length,
    unknown_scans: card.scans.filter((scan) => scan.deviceType === "unknown").length,
  };
}

export async function adminUpdateCard(input: {
  cardId: string;
  ownerEmail?: string | null;
  status: "unassigned" | "active" | "disabled";
  linkType?: LinkType | null;
  destinationUrl?: string | null;
  label?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const card = await prisma.card.findUnique({
    where: { id: input.cardId },
  });

  if (!card) return { ok: false, error: "Card not found" };

  let ownerId = card.ownerId;

  if (input.status === "unassigned") {
    ownerId = null;
  } else {
    if (input.ownerEmail) {
      const owner = await prisma.user.findUnique({
        where: { email: input.ownerEmail.trim().toLowerCase() },
      });

      if (!owner) {
        return {
          ok: false,
          error: `No account found for ${input.ownerEmail}. Ask the owner to sign in once, then try again.`,
        };
      }

      ownerId = owner.id;
    } else if (!ownerId) {
      return {
        ok: false,
        error: "An owner email is required for an active or disabled card",
      };
    }
  }

  await prisma.card.update({
    where: { id: input.cardId },
    data: {
      ownerId,
      status: input.status,
      linkType:
        input.status === "unassigned"
          ? null
          : (input.linkType ?? null),
      destinationUrl:
        input.status === "unassigned" ? null : (input.destinationUrl ?? null),
      label: input.status === "unassigned" ? null : (input.label ?? null),
    },
  });

  return { ok: true };
}

export async function adminGenerateCards(input: {
  quantity: number;
  startNumber?: number;
  resellerId?: string | null;
}): Promise<CardRow[]> {
  const quantity = Math.min(Math.max(input.quantity, 1), 100);

  return prisma.$transaction(
    async (tx) => {
      // Serialize number allocation so two superadmins cannot create the same
      // sequential card number at the same time.
      await tx.$executeRaw`select pg_advisory_xact_lock(918273645)`;

      const aggregate = await tx.card.aggregate({
        _max: { cardNumber: true },
      });
      const highest = aggregate._max.cardNumber ?? 0;
      const autoStart = highest + 1;
      let nextNumber = input.startNumber ?? autoStart;

      if (input.startNumber != null) {
        const requestedNumbers = Array.from(
          { length: quantity },
          (_, index) => nextNumber + index,
        );
        const requestedCodes = requestedNumbers.map(formatCardNumber);
        const conflicts = await tx.card.findMany({
          where: {
            OR: [
              { cardNumber: { in: requestedNumbers } },
              { code: { in: requestedCodes } },
            ],
          },
          select: { cardNumber: true, code: true },
        });

        if (conflicts.length > 0) {
          const labels = conflicts
            .map((card) =>
              card.cardNumber == null
                ? card.code
                : formatCardNumber(card.cardNumber),
            )
            .slice(0, 6)
            .join(", ");
          const suffix = conflicts.length > 6 ? "…" : "";
          throw new CardGenerationError(
            `These card numbers are already used: ${labels}${suffix}. Choose a different starting number.`,
          );
        }
      }

      const created: CardRow[] = [];

      while (created.length < quantity) {
        const code = formatCardNumber(nextNumber);
        const existing = await tx.card.findFirst({
          where: {
            OR: [{ cardNumber: nextNumber }, { code }],
          },
          select: { id: true },
        });

        if (existing) {
          nextNumber += 1;
          continue;
        }

        const row = await tx.card.create({
          data: {
            code,
            cardNumber: nextNumber,
            resellerId: input.resellerId ?? null,
            ...initialCardLicense(),
          },
        });

        created.push({
          id: row.id,
          code: row.code,
          card_number: row.cardNumber,
          owner_id: row.ownerId,
          status: row.status as CardRow["status"],
          link_type: (row.linkType ?? null) as LinkType | null,
          destination_url: row.destinationUrl,
          label: row.label,
          created_at: row.createdAt.toISOString(),
          updated_at: row.updatedAt.toISOString(),
        });

        nextNumber += 1;
      }

      return created;
    },
    { maxWait: 5_000, timeout: 30_000 },
  );
}
