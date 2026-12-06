import { NextResponse } from "next/server";
import { getGuestToken } from "@/lib/guest-session";
import { getGuestOrders, getSessionBill } from "@/lib/dine-service";
import type { GuestOrder, SessionBill } from "@/types/database";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type GuestState = {
  orders: GuestOrder[];
  bill: SessionBill | null;
};

const EMPTY_STATE: GuestState = { orders: [], bill: null };

const NO_STORE = { headers: { "Cache-Control": "no-store" } } as const;

export async function GET() {
  const token = await getGuestToken();
  if (!token) {
    return NextResponse.json(EMPTY_STATE satisfies GuestState, NO_STORE);
  }

  try {
    const [orders, bill] = await Promise.all([
      getGuestOrders(token),
      getSessionBill(token),
    ]);

    return NextResponse.json(
      { orders, bill } satisfies GuestState,
      NO_STORE,
    );
  } catch (error) {
    console.error("Guest state polling failed", error);
    return NextResponse.json(EMPTY_STATE satisfies GuestState, NO_STORE);
  }
}
