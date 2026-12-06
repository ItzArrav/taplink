import { NextResponse } from "next/server";
import { getGuestToken } from "@/lib/guest-session";
import { getGuestOrders } from "@/lib/dine-service";
import type { GuestOrder } from "@/types/database";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NO_STORE = { headers: { "Cache-Control": "no-store" } } as const;

export async function GET() {
  const token = await getGuestToken();
  if (!token) {
    return NextResponse.json([] satisfies GuestOrder[], NO_STORE);
  }

  try {
    const orders = await getGuestOrders(token);
    return NextResponse.json(orders satisfies GuestOrder[], NO_STORE);
  } catch (error) {
    console.error("Guest order polling failed", error);
    return NextResponse.json([] satisfies GuestOrder[], NO_STORE);
  }
}
