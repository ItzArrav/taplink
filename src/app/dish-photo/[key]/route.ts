import { prisma } from "@/lib/db";
import { DISH_PHOTO_KEY_RE } from "@/lib/dish-photos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CACHE_HEADERS = {
  "Cache-Control": "public, max-age=31536000, immutable",
  "Netlify-CDN-Cache-Control": "public, max-age=31536000, immutable",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  if (!DISH_PHOTO_KEY_RE.test(key)) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const row = await prisma.dishPhoto.findUnique({
      where: { key },
      select: { status: true, data: true, mimeType: true },
    });
    if (!row || row.status !== "found" || !row.data) {
      return new Response("Not found", {
        status: 404,
        headers: { "Cache-Control": "public, max-age=60" },
      });
    }
    return new Response(row.data as unknown as BodyInit, {
      status: 200,
      headers: {
        ...CACHE_HEADERS,
        "Content-Type": row.mimeType || "image/jpeg",
        "Content-Length": String(row.data.byteLength),
      },
    });
  } catch (error) {
    console.error("Dish photo read failed", error);
    return new Response("Not found", { status: 404 });
  }
}
