import "server-only";

import {
  createHash,
  createPublicKey,
  createVerify,
  randomBytes,
  timingSafeEqual,
  type JsonWebKey as NodeJsonWebKey,
} from "node:crypto";
import { sanitizeNextPath } from "@/lib/safe-next";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";

export const GOOGLE_OAUTH_COOKIE = "taplink_google_oauth";
export const GOOGLE_OAUTH_TTL_SECONDS = 10 * 60;

export type GoogleOAuthCookie = {
  state: string;
  codeVerifier: string;
  nonce: string;
  next: string;
};

export type GoogleIdentity = {
  sub: string;
  email: string;
  name: string | null;
  picture: string | null;
};

type GoogleJwk = NodeJsonWebKey & { kid?: string };

let certCache: { keys: GoogleJwk[]; fetchedAt: number } | null = null;

function clientId() {
  return process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
}

function clientSecret() {
  return process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
}

export function isGoogleAuthConfigured() {
  return Boolean(clientId() && clientSecret());
}

export function createGoogleOAuthRequest() {
  const state = randomBytes(24).toString("base64url");
  const codeVerifier = randomBytes(48).toString("base64url");
  const nonce = randomBytes(24).toString("base64url");
  const codeChallenge = createHash("sha256")
    .update(codeVerifier, "utf8")
    .digest("base64url");
  return { state, codeVerifier, codeChallenge, nonce };
}

export function buildGoogleAuthUrl({
  redirectUri,
  state,
  codeChallenge,
  nonce,
}: {
  redirectUri: string;
  state: string;
  codeChallenge: string;
  nonce: string;
}) {
  const params = new URLSearchParams({
    client_id: clientId(),
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export function encodeGoogleOAuthCookie(data: GoogleOAuthCookie) {
  return Buffer.from(JSON.stringify(data), "utf8").toString("base64url");
}

export function decodeGoogleOAuthCookie(
  value: string | null | undefined,
): GoogleOAuthCookie | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(value, "base64url").toString("utf8"),
    ) as Partial<GoogleOAuthCookie>;
    if (
      typeof parsed.state !== "string" ||
      typeof parsed.codeVerifier !== "string" ||
      typeof parsed.nonce !== "string" ||
      typeof parsed.next !== "string" ||
      !parsed.state ||
      !parsed.codeVerifier ||
      !parsed.nonce
    ) {
      return null;
    }
    return {
      state: parsed.state,
      codeVerifier: parsed.codeVerifier,
      nonce: parsed.nonce,
      next: sanitizeNextPath(parsed.next, "/dashboard"),
    };
  } catch {
    return null;
  }
}

export function safeEqualState(left: string, right: string) {
  const a = Buffer.from(left, "utf8");
  const b = Buffer.from(right, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function exchangeGoogleCode({
  code,
  redirectUri,
  codeVerifier,
}: {
  code: string;
  redirectUri: string;
  codeVerifier: string;
}) {
  if (!isGoogleAuthConfigured()) {
    throw new Error("Google sign-in is not configured.");
  }

  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId(),
      client_secret: clientSecret(),
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
      code_verifier: codeVerifier,
    }),
    signal: AbortSignal.timeout(10000),
  });

  const data = (await response.json().catch(() => null)) as {
    id_token?: string;
    error?: string;
    error_description?: string;
  } | null;

  if (!response.ok || !data?.id_token) {
    throw new Error(
      `Google token exchange failed: ${data?.error ?? response.status}`,
    );
  }

  return { idToken: data.id_token };
}

async function fetchGoogleKeys(force = false): Promise<GoogleJwk[]> {
  if (!force && certCache && Date.now() - certCache.fetchedAt < 3_600_000) {
    return certCache.keys;
  }
  const response = await fetch(GOOGLE_CERTS_URL, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error("Could not load Google signing keys.");
  }
  const data = (await response.json()) as { keys?: GoogleJwk[] };
  if (!Array.isArray(data.keys)) {
    throw new Error("Invalid Google signing keys response.");
  }
  certCache = { keys: data.keys, fetchedAt: Date.now() };
  return data.keys;
}

export async function verifyGoogleIdToken(
  idToken: string,
  expectedNonce: string,
): Promise<GoogleIdentity> {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("Invalid Google ID token.");
  const [headerB64, payloadB64, signatureB64] = parts;

  let header: { alg?: string; kid?: string };
  let payload: {
    iss?: string;
    aud?: string | string[];
    sub?: string;
    email?: string;
    email_verified?: boolean | string;
    exp?: number;
    iat?: number;
    nonce?: string;
    name?: string;
    picture?: string;
  };
  try {
    header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8"));
    payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    throw new Error("Invalid Google ID token.");
  }

  if (header.alg !== "RS256") {
    throw new Error("Unsupported Google token algorithm.");
  }

  let keys = await fetchGoogleKeys();
  let jwk = keys.find((key) => key.kid === header.kid);
  if (!jwk) {
    keys = await fetchGoogleKeys(true);
    jwk = keys.find((key) => key.kid === header.kid);
  }
  if (!jwk) throw new Error("Unknown Google signing key.");

  const publicKey = createPublicKey({ key: jwk, format: "jwk" });
  const verifier = createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  if (!verifier.verify(publicKey, Buffer.from(signatureB64, "base64url"))) {
    throw new Error("Invalid Google token signature.");
  }

  const expectedAud = clientId();
  const audOk = Array.isArray(payload.aud)
    ? payload.aud.includes(expectedAud)
    : payload.aud === expectedAud;
  if (!audOk) throw new Error("Google token audience mismatch.");

  const issuer = payload.iss ?? "";
  if (issuer !== "accounts.google.com" && issuer !== "https://accounts.google.com") {
    throw new Error("Google token issuer mismatch.");
  }

  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== "number" || payload.exp < now - 30) {
    throw new Error("Google token expired.");
  }
  if (typeof payload.iat === "number" && payload.iat > now + 300) {
    throw new Error("Google token issued in the future.");
  }
  if (!expectedNonce || payload.nonce !== expectedNonce) {
    throw new Error("Google token nonce mismatch.");
  }
  if (!payload.sub || typeof payload.sub !== "string") {
    throw new Error("Google token missing subject.");
  }
  if (!payload.email || typeof payload.email !== "string") {
    throw new Error("Google account did not share an email address.");
  }
  if (payload.email_verified !== true && payload.email_verified !== "true") {
    throw new Error("Google account email is not verified.");
  }

  return {
    sub: payload.sub,
    email: payload.email.trim().toLowerCase(),
    name: typeof payload.name === "string" ? payload.name : null,
    picture: typeof payload.picture === "string" ? payload.picture : null,
  };
}
