import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { secureCookies } from "@/lib/cookie-security";
import { sanitizeNextPath } from "@/lib/safe-next";

export const PENDING_2FA_COOKIE = "taplink_2fa";
export const PENDING_2FA_TTL_SECONDS = 10 * 60;

type PendingPayload = {
  uid: string;
  next: string;
  exp: number;
  purpose: "pending-2fa";
};

function signingKey() {
  const raw = process.env.TOTP_ENCRYPTION_KEY?.trim();
  if (!raw) return null;
  return createHash("sha256")
    .update(`taplink-pending-2fa:${raw}`, "utf8")
    .digest();
}

function sign(value: string, key: Buffer) {
  return createHmac("sha256", key).update(value, "utf8").digest("base64url");
}

export function createPending2faToken(userId: string, next: string) {
  const key = signingKey();
  if (!key) return null;
  const payload: PendingPayload = {
    uid: userId,
    next: sanitizeNextPath(next, "/dashboard"),
    exp: Math.floor(Date.now() / 1000) + PENDING_2FA_TTL_SECONDS,
    purpose: "pending-2fa",
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  return `${encoded}.${sign(encoded, key)}`;
}

export function parsePending2faToken(token: string | null | undefined) {
  if (!token) return null;
  const key = signingKey();
  if (!key) return null;

  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;

  const expected = sign(encoded, key);
  const left = Buffer.from(signature, "utf8");
  const right = Buffer.from(expected, "utf8");
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as PendingPayload;
    if (
      payload.purpose !== "pending-2fa" ||
      typeof payload.uid !== "string" ||
      typeof payload.exp !== "number" ||
      payload.exp * 1000 <= Date.now()
    ) {
      return null;
    }
    return {
      userId: payload.uid,
      next: sanitizeNextPath(payload.next, "/dashboard"),
      expiresAt: new Date(payload.exp * 1000),
    };
  } catch {
    return null;
  }
}

export async function pending2faCookieOptions(
  maxAge = PENDING_2FA_TTL_SECONDS,
) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: await secureCookies(),
    path: "/",
    maxAge,
  };
}

export async function getPending2fa() {
  const store = await cookies();
  return parsePending2faToken(store.get(PENDING_2FA_COOKIE)?.value);
}

export async function setPending2faCookie(userId: string, next: string) {
  const token = createPending2faToken(userId, next);
  if (!token) return false;
  const store = await cookies();
  store.set(PENDING_2FA_COOKIE, token, await pending2faCookieOptions());
  return true;
}

export async function clearPending2faCookie() {
  const store = await cookies();
  store.set(PENDING_2FA_COOKIE, "", {
    ...(await pending2faCookieOptions(0)),
    maxAge: 0,
  });
}
