import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await getAuthUser();
  if (!auth) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const [user, cards, venues, workspace, sessions] = await Promise.all([
    prisma.user.findUnique({
      where: { id: auth.id },
      select: { id: true, email: true, role: true, createdAt: true },
    }),
    prisma.card.findMany({
      where: { ownerId: auth.id },
      select: {
        code: true,
        status: true,
        linkType: true,
        destinationUrl: true,
        label: true,
        vcardData: true,
        hubData: true,
        licenseStatus: true,
        renewsAt: true,
        createdAt: true,
        _count: { select: { scans: true } },
      },
    }),
    prisma.venue.findMany({
      where: { ownerId: auth.id },
      select: { name: true, slug: true, currency: true, createdAt: true },
    }),
    prisma.workspace.findFirst({
      where: { ownerId: auth.id },
      select: {
        name: true,
        slug: true,
        createdAt: true,
        subscription: {
          select: {
            planTier: true,
            status: true,
            currentPeriodEnd: true,
          },
        },
      },
    }),
    prisma.session.findMany({
      where: { userId: auth.id },
      select: {
        id: true,
        createdAt: true,
        lastSeenAt: true,
        expiresAt: true,
        ipAddress: true,
        userAgent: true,
      },
    }),
  ]);

  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const payload = {
    exportedAt: new Date().toISOString(),
    user,
    cards,
    venues,
    workspace,
    sessions,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="taplink-export.json"`,
      "Cache-Control": "no-store",
    },
  });
}
