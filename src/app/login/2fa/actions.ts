"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { clearPending2faCookie, getPending2fa } from "@/lib/two-factor";
import {
  ADMIN_OTP_MAX_ATTEMPTS,
  ADMIN_OTP_RESEND_COOLDOWN_SECONDS,
  getSuperadminOtpEmail,
  isAdminOtpConfigured,
  issueAdminEmailOtp,
  verifyAdminOtpCode,
} from "@/lib/admin-otp";
import { checkRateLimit } from "@/lib/rate-limit";
import { clientIpFromHeaders } from "@/lib/device";
import { notifyOps } from "@/lib/ops-alerts";

export type OtpState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "resent"; message: string };

async function pendingSuperadmin() {
  const pending = await getPending2fa();
  if (!pending) return null;
  const user = await prisma.user.findUnique({
    where: { id: pending.userId },
    select: {
      id: true,
      email: true,
      role: true,
      deletedAt: true,
    },
  });
  if (
    !user ||
    user.deletedAt ||
    user.role !== "superadmin" ||
    !isAdminOtpConfigured()
  ) {
    return null;
  }
  return { pending, user };
}

async function audit(
  user: { id: string; email: string; role: string },
  action: string,
  metadata?: Record<string, unknown>,
) {
  try {
    const headerStore = await headers();
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action,
        entityType: "user",
        entityId: user.id,
        metadata: metadata
          ? (metadata as Prisma.InputJsonValue)
          : undefined,
        ipAddress: clientIpFromHeaders(headerStore),
        userAgent: headerStore.get("user-agent")?.slice(0, 512) ?? null,
      },
    });
  } catch (error) {
    console.error("2FA audit log failed", error);
  }
}

export async function verifyEmailOtpLogin(
  _previous: OtpState,
  formData: FormData,
): Promise<OtpState> {
  const context = await pendingSuperadmin();
  if (!context) {
    await clearPending2faCookie();
    redirect("/login?error=2fa-expired");
  }
  const { pending, user } = context;

  const headerStore = await headers();
  const ip = clientIpFromHeaders(headerStore);
  const limit = await checkRateLimit(`2fa:${user.id}:${ip}`, {
    limit: 5,
    windowSeconds: 300,
    prefix: "auth",
  });
  if (!limit.success) {
    return {
      status: "error",
      message: "Too many verification attempts. Try again in a few minutes.",
    };
  }

  const code = String(formData.get("code") ?? "").trim();
  if (!/^\d{6}$/.test(code)) {
    return {
      status: "error",
      message: "Enter the 6-digit code from your email.",
    };
  }

  const otp = await prisma.adminEmailOtp.findFirst({
    where: {
      userId: user.id,
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!otp) {
    return {
      status: "error",
      message: "That code has expired. Send a new code and try again.",
    };
  }

  if (otp.attempts >= ADMIN_OTP_MAX_ATTEMPTS) {
    await prisma.adminEmailOtp.update({
      where: { id: otp.id },
      data: { consumedAt: new Date() },
    });
    await audit(user, "auth.2fa_failed", {
      method: "email_otp",
      reason: "attempts_exhausted",
    });
    return {
      status: "error",
      message: "Too many incorrect attempts. Send a new code and try again.",
    };
  }

  if (!verifyAdminOtpCode(user.id, code, otp.codeHash)) {
    await prisma.adminEmailOtp.update({
      where: { id: otp.id },
      data: { attempts: { increment: 1 } },
    });
    await audit(user, "auth.2fa_failed", { method: "email_otp" });
    return {
      status: "error",
      message: "That code is incorrect. Check the latest email and try again.",
    };
  }

  await prisma.adminEmailOtp.update({
    where: { id: otp.id },
    data: { consumedAt: new Date() },
  });
  await createSession(user.id);
  await clearPending2faCookie();
  await audit(user, "auth.2fa_success", { method: "email_otp" });
  await notifyOps("admin_login", { email: user.email, method: "email_otp" });
  redirect(pending.next);
}

export async function resendEmailOtp(): Promise<OtpState> {
  const context = await pendingSuperadmin();
  if (!context) {
    await clearPending2faCookie();
    redirect("/login?error=2fa-expired");
  }
  const { user } = context;

  const limit = await checkRateLimit(`2fa-resend:${user.id}`, {
    limit: 1,
    windowSeconds: ADMIN_OTP_RESEND_COOLDOWN_SECONDS,
    prefix: "auth",
  });
  if (!limit.success) {
    return {
      status: "error",
      message: "Please wait a moment before requesting another code.",
    };
  }

  const delivery = await issueAdminEmailOtp(user.id);
  if (!delivery.delivered) {
    console.error("Admin verification code could not be sent", {
      userId: user.id,
      provider: delivery.provider,
      error: delivery.error,
    });
    return {
      status: "error",
      message: "We couldn't send a new code. Try again in a moment.",
    };
  }

  await audit(user, "auth.2fa_code_resent", { method: "email_otp" });
  return {
    status: "resent",
    message: `A new code was sent to ${getSuperadminOtpEmail()}.`,
  };
}
