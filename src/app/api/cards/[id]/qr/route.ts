import { NextResponse, type NextRequest } from "next/server";
import { getRequestBaseUrl } from "@/lib/app-url";
import { generateCardQrPng, generateCardQrSvg } from "@/lib/qr";
import { cardDisplayNumber } from "@/lib/card-number";
import { getCurrentProfile } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { cardIdSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const parsedId = cardIdSchema.safeParse(id);
  if (!parsedId.success) {
    return new NextResponse("Invalid card id", { status: 400 });
  }

  const profile = await getCurrentProfile();
  if (!profile) {
    return new NextResponse("Sign in required", { status: 401 });
  }

  let card: {
    code: string;
    cardNumber: number | null;
    ownerId: string | null;
    resellerId: string | null;
  } | null;
  try {
    card = await prisma.card.findUnique({
      where: { id: parsedId.data },
      select: {
        code: true,
        cardNumber: true,
        ownerId: true,
        resellerId: true,
      },
    });
  } catch (error) {
    console.error("QR route card lookup failed", error);
    return new NextResponse("Could not load card", { status: 500 });
  }

  if (!card) {
    return new NextResponse("Card not found", { status: 404 });
  }

  // Only the card's owner, its assigned reseller or a superadmin may fetch
  // its QR asset.
  if (
    card.ownerId !== profile.id &&
    card.resellerId !== profile.id &&
    profile.role !== "superadmin"
  ) {
    return new NextResponse("You don't have access to this card", {
      status: 403,
    });
  }

  const baseUrl = getRequestBaseUrl(request);
  const shortUrl = `${baseUrl}/c/${card.code}`;
  const numberLabel = cardDisplayNumber(card.cardNumber);
  const format = request.nextUrl.searchParams.get("format") === "svg" ? "svg" : "png";
  const download = request.nextUrl.searchParams.get("download") === "1";
  const filename = `taplink-${numberLabel || card.code}.${format}`;
  const disposition = `${download ? "attachment" : "inline"}; filename="${filename}"`;

  try {
    if (format === "svg") {
      const svg = await generateCardQrSvg(shortUrl, numberLabel);
      return new NextResponse(svg, {
        headers: {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Content-Disposition": disposition,
          "Cache-Control": "private, max-age=3600",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const png = await generateCardQrPng(shortUrl, numberLabel);
    return new NextResponse(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": disposition,
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("QR generation failed", error);
    return new NextResponse("Could not generate QR code", { status: 500 });
  }
}
