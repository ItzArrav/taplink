import { NextResponse, type NextRequest } from "next/server";
import {
  getCurrentProfile,
  getVenueForProfile,
  hasVenuePermission,
} from "@/lib/auth";
import { getKitchenOrders, getVenueBoardData } from "@/lib/venue-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const scope =
    request.nextUrl.searchParams.get("scope") === "kitchen"
      ? "kitchen"
      : "board";

  const allowed =
    scope === "kitchen"
      ? hasVenuePermission(profile, "kitchen")
      : hasVenuePermission(profile, "orders") ||
        hasVenuePermission(profile, "billing");

  if (!allowed) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const venue = await getVenueForProfile(profile);
  if (!venue) {
    return NextResponse.json({ ok: false, error: "no_venue" }, { status: 404 });
  }

  const noStore = { headers: { "Cache-Control": "no-store" } } as const;

  if (scope === "kitchen") {
    return NextResponse.json(
      { ok: true, orders: await getKitchenOrders(venue.id) },
      noStore,
    );
  }

  return NextResponse.json(
    { ok: true, ...(await getVenueBoardData(venue.id)) },
    noStore,
  );
}
