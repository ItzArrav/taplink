import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  DISH_PHOTO_BATCH_LIMIT,
  lookupDishPhotos,
} from "@/lib/dish-photos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json(
      { ok: false, error: "Sign in to find dish photos." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Those dish names could not be read." },
      { status: 400 },
    );
  }

  const deep = (body as { deep?: unknown } | null)?.deep === true;

  const limit = await checkRateLimit(
    `${deep ? "dish-photos-deep" : "dish-photos"}:${profile.id}`,
    deep
      ? { limit: 24, windowSeconds: 600, prefix: "dish-photos-deep" }
      : { limit: 60, windowSeconds: 600, prefix: "dish-photos" },
  );
  if (!limit.success) {
    return NextResponse.json(
      { ok: false, error: "Too many photo lookups. Try again in a few minutes." },
      { status: 429 },
    );
  }

  const rawNames = (body as { names?: unknown } | null)?.names;
  if (!Array.isArray(rawNames) || rawNames.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Add at least one dish name." },
      { status: 400 },
    );
  }
  if (rawNames.length > DISH_PHOTO_BATCH_LIMIT) {
    return NextResponse.json(
      {
        ok: false,
        error: `Look up to ${DISH_PHOTO_BATCH_LIMIT} dishes at a time.`,
      },
      { status: 400 },
    );
  }

  const names: string[] = [];
  for (const entry of rawNames) {
    if (typeof entry !== "string") continue;
    const name = entry.replace(/\s+/g, " ").trim().slice(0, 100);
    if (name.length >= 2) names.push(name);
  }
  if (names.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Add at least one dish name." },
      { status: 400 },
    );
  }

  try {
    const results = await lookupDishPhotos(names, { deep });
    return NextResponse.json({ ok: true, results });
  } catch (error) {
    console.error("Dish photo lookup failed", error);
    return NextResponse.json(
      { ok: false, error: "Dish photos could not be loaded right now." },
      { status: 500 },
    );
  }
}
