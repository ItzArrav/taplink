import { NextResponse, type NextRequest } from "next/server";
import { getRequestBaseUrl } from "@/lib/app-url";
import { BRANCH_COOKIE, getCurrentProfile } from "@/lib/auth";
import { secureCookies } from "@/lib/cookie-security";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Opens the owner-style order panel for a restaurant from the superadmin
 * output screen, selecting that restaurant's branch in a new tab.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const base = getRequestBaseUrl(request);
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.redirect(new URL("/admin/login", base));
  }
  if (profile.role !== "superadmin") {
    return NextResponse.redirect(new URL("/dashboard", base));
  }

  const { id } = await context.params;
  const venue = await prisma.venue.findUnique({
    where: { id },
    select: { branchId: true },
  });
  if (!venue) {
    return NextResponse.redirect(new URL("/admin/restaurants", base));
  }
  const target = new URL("/venue", base);

  const response = NextResponse.redirect(target);
  if (venue.branchId) {
    response.cookies.set(BRANCH_COOKIE, venue.branchId, {
      httpOnly: true,
      sameSite: "lax",
      secure: await secureCookies(request),
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  }
  return response;
}
