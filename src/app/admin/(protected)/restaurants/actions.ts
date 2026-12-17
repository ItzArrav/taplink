"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { BRANCH_COOKIE, requireAdminProfile } from "@/lib/auth";
import { secureCookies } from "@/lib/cookie-security";
import { prisma } from "@/lib/db";

export async function openRestaurantPanel(formData: FormData) {
  await requireAdminProfile();
  const venueId = String(formData.get("venueId") ?? "");
  if (!venueId) redirect("/admin/restaurants");

  const venue = await prisma.venue.findUnique({
    where: { id: venueId },
    select: { branchId: true },
  });

  if (venue?.branchId) {
    const cookieStore = await cookies();
    cookieStore.set(BRANCH_COOKIE, venue.branchId, {
      httpOnly: true,
      sameSite: "lax",
      secure: await secureCookies(),
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  }

  redirect("/venue");
}
