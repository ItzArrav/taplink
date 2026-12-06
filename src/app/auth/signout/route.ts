import { NextResponse, type NextRequest } from "next/server";
import { destroyCurrentSession } from "@/lib/auth";
import { getRequestBaseUrl } from "@/lib/app-url";
import { sanitizeNextPath } from "@/lib/safe-next";

export async function POST(request: NextRequest) {
  const next = sanitizeNextPath(request.nextUrl.searchParams.get("next"), "/");
  const baseUrl = getRequestBaseUrl(request);

  await destroyCurrentSession();

  return NextResponse.redirect(new URL(next, baseUrl), { status: 303 });
}
