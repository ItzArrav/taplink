import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getRequestBaseUrl } from "@/lib/app-url";
import { isDynamicQrCategory } from "@/lib/qr-suite";
import { buildQrShortUrl } from "@/lib/qr-suite-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function csvCell(value: string | number | null | undefined) {
  let text = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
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

  const typeParam = request.nextUrl.searchParams.get("type");
  const categoryFilter =
    typeParam && typeParam !== "all" && isDynamicQrCategory(typeParam)
      ? typeParam
      : null;

  const cards = await prisma.card.findMany({
    where: {
      qrCategory: categoryFilter ? categoryFilter : { not: null },
    },
    orderBy: { createdAt: "desc" },
    take: 5000,
    select: {
      code: true,
      qrCategory: true,
      label: true,
      destinationUrl: true,
      editPin: true,
      _count: { select: { scans: true } },
    },
  });

  const baseUrl = getRequestBaseUrl(request);
  const header =
    "code,category,label,short_url,target,edit_pin,scans\n";
  const rows = cards
    .map((card) =>
      [
        card.code.toUpperCase(),
        card.qrCategory ?? "",
        card.label ?? "",
        buildQrShortUrl(baseUrl, card.code),
        card.destinationUrl ?? "",
        card.editPin ?? "",
        card._count.scans,
      ]
        .map(csvCell)
        .join(","),
    )
    .join("\n");

  return new NextResponse(`\uFEFF${header}${rows}\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="taplink-dynamic-qr-codes.csv"',
      "Cache-Control": "no-store",
    },
  });
}
