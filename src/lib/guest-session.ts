import { cookies } from "next/headers";

export const GUEST_COOKIE = "taplink_guest";
export const GUEST_COOKIE_MAX_AGE = 60 * 60 * 4;

/** The opaque token that links a guest browser to a table session. */
export async function getGuestToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(GUEST_COOKIE)?.value ?? null;
}
