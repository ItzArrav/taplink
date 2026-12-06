import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { cleanupStaleGuestSessions } from "@/lib/dine-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret) {
    return request.headers.get("authorization") === `Bearer ${secret}`;
  }

  const profile = await getCurrentProfile();
  return profile?.role === "superadmin";
}

export async function POST(request: NextRequest) {
  if (!(await authorized(request))) {
    return NextResponse.json(
      { ok: false, error: "unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const closed = await cleanupStaleGuestSessions();
    return NextResponse.json(
      { ok: true, closed },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Guest session cleanup failed", error);
    return NextResponse.json(
      { ok: false, error: "cleanup_failed" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
