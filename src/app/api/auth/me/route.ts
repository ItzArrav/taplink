import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = {
  "Cache-Control": "no-store, max-age=0",
} as const;

export async function GET() {
  const user = await getAuthUser();
  return NextResponse.json(
    { authenticated: Boolean(user) },
    { headers: noStore },
  );
}
