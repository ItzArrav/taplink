import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  buildVcardFile,
  parseVcardData,
  vcardFilename,
} from "@/lib/profiles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> },
) {
  const { code } = await context.params;

  const card = await prisma.card.findUnique({
    where: { code: code.toLowerCase() },
    select: { status: true, linkType: true, vcardData: true },
  });

  if (!card || card.status !== "active" || card.linkType !== "vcard") {
    return new NextResponse("Not found", { status: 404 });
  }

  const profile = parseVcardData(card.vcardData);
  if (!profile) {
    return new NextResponse("Not found", { status: 404 });
  }

  return new NextResponse(buildVcardFile(profile), {
    headers: {
      "Content-Type": "text/vcard; charset=utf-8",
      "Content-Disposition": `attachment; filename="${vcardFilename(profile)}"`,
      "Cache-Control": "no-store",
    },
  });
}
