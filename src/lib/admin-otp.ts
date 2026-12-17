import "server-only";

import {
  createHash,
  createHmac,
  randomInt,
  timingSafeEqual,
} from "node:crypto";
import { prisma } from "@/lib/db";
import { sendAdminOtpEmail } from "@/lib/email";
import { isEmailDeliveryConfigured } from "@/lib/notifications";

export const ADMIN_OTP_TTL_MINUTES = 10;
export const ADMIN_OTP_MAX_ATTEMPTS = 5;
export const ADMIN_OTP_RESEND_COOLDOWN_SECONDS = 45;

const DEFAULT_SUPERADMIN_OTP_EMAIL = "taplinkqr@gmail.com";

/**
 * Where superadmin sign-in codes are delivered. Fixed to the deployment's
 * admin inbox unless overridden with SUPERADMIN_OTP_EMAIL.
 */
export function getSuperadminOtpEmail() {
  const configured = process.env.SUPERADMIN_OTP_EMAIL?.trim().toLowerCase();
  return configured || DEFAULT_SUPERADMIN_OTP_EMAIL;
}

function otpKey() {
  const raw = process.env.TOTP_ENCRYPTION_KEY?.trim();
  if (!raw) return null;
  return createHash("sha256")
    .update(`taplink-admin-email-otp:${raw}`, "utf8")
    .digest();
}

export function isAdminOtpConfigured() {
  return otpKey() !== null && isEmailDeliveryConfigured();
}

export function generateAdminOtpCode() {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashAdminOtpCode(userId: string, code: string) {
  const key = otpKey();
  if (!key) return null;
  return createHmac("sha256", key)
    .update(`${userId}:${code}`, "utf8")
    .digest("hex");
}

export function verifyAdminOtpCode(userId: string, code: string, hash: string) {
  const candidate = hashAdminOtpCode(userId, code);
  if (!candidate) return false;
  const left = Buffer.from(candidate, "utf8");
  const right = Buffer.from(hash, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export async function issueAdminEmailOtp(userId: string): Promise<{
  delivered: boolean;
  email: string;
  provider: "smtp" | "resend" | "none";
  error?: string;
}> {
  const email = getSuperadminOtpEmail();
  if (!isAdminOtpConfigured()) {
    return {
      delivered: false,
      email,
      provider: "none",
      error: "Admin verification is not configured for this deployment.",
    };
  }

  const code = generateAdminOtpCode();
  const codeHash = hashAdminOtpCode(userId, code);
  if (!codeHash) {
    return {
      delivered: false,
      email,
      provider: "none",
      error: "Admin verification is not configured for this deployment.",
    };
  }

  // At most one active code per superadmin: retire older unused codes first.
  await prisma.adminEmailOtp.updateMany({
    where: { userId, consumedAt: null },
    data: { consumedAt: new Date() },
  });

  const expiresAt = new Date(
    Date.now() + ADMIN_OTP_TTL_MINUTES * 60 * 1000,
  );

  await prisma.adminEmailOtp.create({
    data: { userId, codeHash, expiresAt },
  });

  const delivery = await sendAdminOtpEmail({
    to: email,
    code,
    ttlMinutes: ADMIN_OTP_TTL_MINUTES,
  });

  return {
    delivered: delivery.delivered,
    email,
    provider: delivery.provider,
    error: delivery.error,
  };
}
