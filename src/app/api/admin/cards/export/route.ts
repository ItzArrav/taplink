import { NextResponse, type NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { getCurrentProfile } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getRequestBaseUrl } from "@/lib/app-url";
import type { CardStatus } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUS_VALUES: CardStatus[] = ["unassigned", "active", "disabled"];

function parseStatus(value: string | null): CardStatus | null {
  return value && STATUS_VALUES.includes(value as CardStatus)
    ? (value as CardStatus)
    : null;
}

function csvCell(value: string | number | null | undefined): string {
  let text = value == null ? "" : String(value);
  // Prevent spreadsheet formula injection from user-controlled fields.
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export async function GET(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return new NextResponse("Sign in required", { status: 401 });
  }
  if (profile.role !== "superadmin") {
    return new NextResponse("Admin access required", { status: 403 });
  }

  const search = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 120);
  const status = parseStatus(request.nextUrl.searchParams.get("status"));

  const trimmedSearch = search || null;
  const where: Prisma.CardWhereInput = {
    ...(status ? { status } : {}),
    ...(trimmedSearch
      ? {
          OR: [
            { code: { contains: trimmedSearch, mode: "insensitive" } },
            { label: { contains: trimmedSearch, mode: "insensitive" } },
            {
              owner: {
                email: { contains: trimmedSearch, mode: "insensitive" },
              },
            },
          ],
        }
      : {}),
  };

  try {
    const cards = await prisma.card.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 5000,
      select: {
        code: true,
        status: true,
        label: true,
        linkType: true,
        destinationUrl: true,
        createdAt: true,
        owner: { select: { email: true } },
        _count: { select: { scans: true } },
      },
    });

    const baseUrl = getRequestBaseUrl(request);
    const header = [
      "code",
      "short_url",
      "status",
      "owner_email",
      "label",
      "link_type",
      "destination_url",
      "scan_total",
      "created_at",
    ].join(",");

    const rows = cards.map((card) =>
      [
        csvCell(card.code),
        csvCell(`${baseUrl}/c/${card.code}`),
        csvCell(card.status),
        csvCell(card.owner?.email ?? null),
        csvCell(card.label),
        csvCell(card.linkType),
        csvCell(card.destinationUrl),
        csvCell(card._count.scans),
        csvCell(card.createdAt.toISOString()),
      ].join(","),
    );

    const csv = `\uFEFF${header}\n${rows.join("\n")}\n`;
    const date = new Date().toISOString().slice(0, 10);

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="taplink-cards-${date}.csv"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("CSV export failed", error);
    return new NextResponse("Could not export cards", { status: 500 });
  }
}
