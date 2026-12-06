import { NextResponse, type NextRequest } from "next/server";
import { generateQrPng, generateQrSvg } from "@/lib/qr";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const value = request.nextUrl.searchParams.get("value")?.trim() ?? "";
  const format = request.nextUrl.searchParams.get("format")?.toLowerCase();
  const download = request.nextUrl.searchParams.get("download") === "1";
  const sizeParam = Number(request.nextUrl.searchParams.get("size"));
  const size = Number.isFinite(sizeParam)
    ? Math.min(Math.max(Math.trunc(sizeParam), 128), 2048)
    : undefined;

  if (!value || value.length > 1024) {
    return new NextResponse("Invalid QR value", { status: 400 });
  }

  const disposition = download
    ? "attachment; filename=\"taplink-qr.png\""
    : undefined;

  if (format === "png") {
    const png = await generateQrPng(value, size ?? 1024);
    return new NextResponse(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=3600, immutable",
        "X-Content-Type-Options": "nosniff",
        ...(disposition ? { "Content-Disposition": disposition } : {}),
      },
    });
  }

  const svg = await generateQrSvg(value, size ?? 512);

  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
