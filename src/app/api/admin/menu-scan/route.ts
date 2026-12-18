import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  isMenuScanConfigured,
  MENU_SCAN_ALLOWED_MIME,
  MENU_SCAN_MAX_BASE64_CHARS,
  MENU_SCAN_MAX_IMAGES,
  MenuScanError,
  scanMenuImages,
} from "@/lib/menu-scan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "superadmin") {
    return NextResponse.json(
      { ok: false, error: "Superadmin access is required." },
      { status: 403 },
    );
  }

  if (!isMenuScanConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "AI photo scan is not configured. Add GEMINI_API_KEY to enable it.",
      },
      { status: 503 },
    );
  }

  const limit = await checkRateLimit(`menu-scan:${profile.id}`, {
    limit: 12,
    windowSeconds: 600,
    prefix: "ai",
  });
  if (!limit.success) {
    return NextResponse.json(
      { ok: false, error: "Too many AI scans. Try again in a few minutes." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Those photos could not be read." },
      { status: 400 },
    );
  }

  const rawImages = (body as { images?: unknown } | null)?.images;
  if (!Array.isArray(rawImages) || rawImages.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Add at least one menu photo." },
      { status: 400 },
    );
  }
  if (rawImages.length > MENU_SCAN_MAX_IMAGES) {
    return NextResponse.json(
      {
        ok: false,
        error: `Add up to ${MENU_SCAN_MAX_IMAGES} photos at a time.`,
      },
      { status: 400 },
    );
  }

  const images: Array<{ mimeType: string; dataBase64: string }> = [];
  for (const entry of rawImages) {
    const record = (entry ?? {}) as { mimeType?: unknown; data?: unknown };
    const mimeType =
      typeof record.mimeType === "string"
        ? record.mimeType.trim().toLowerCase()
        : "";
    const dataBase64 =
      typeof record.data === "string"
        ? record.data.replace(/\s+/g, "")
        : "";
    if (!MENU_SCAN_ALLOWED_MIME.includes(mimeType)) {
      return NextResponse.json(
        { ok: false, error: "Use JPEG, PNG or WebP photos." },
        { status: 400 },
      );
    }
    if (
      !dataBase64 ||
      dataBase64.length > MENU_SCAN_MAX_BASE64_CHARS ||
      !/^[A-Za-z0-9+/=]+$/.test(dataBase64)
    ) {
      return NextResponse.json(
        { ok: false, error: "One of the photos is too large or unreadable." },
        { status: 400 },
      );
    }
    images.push({ mimeType, dataBase64 });
  }

  try {
    const items = await scanMenuImages(images);
    return NextResponse.json({ ok: true, items });
  } catch (error) {
    if (error instanceof MenuScanError) {
      const status =
        error.code === "not_configured"
          ? 503
          : error.code === "provider_error"
            ? 502
            : 422;
      return NextResponse.json(
        { ok: false, error: error.message },
        { status },
      );
    }
    console.error("Menu scan failed", error);
    return NextResponse.json(
      {
        ok: false,
        error: "AI photo scan failed. Try again or add items manually.",
      },
      { status: 500 },
    );
  }
}
