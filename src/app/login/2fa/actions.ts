"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { clearPending2faCookie, getPending2fa } from "@/lib/two-factor";
import {
  consumeRecoveryCode,
  decryptTotpSecret,
  encryptTotpSecret,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCodes,
  isTotpConfigured,
  verifyTotpCode,
} from "@/lib/totp";
import { checkRateLimit } from "@/lib/rate-limit";
import { clientIpFromHeaders } from "@/lib/device";
import { notifyOps } from "@/lib/ops-alerts";

export type TotpState =
  | { status: "idle" }
  | { status: "error"; message: string };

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
      totpSecret: true,
      totpEnabledAt: true,
      totpRecoveryCodes: true,
    },
  });
  if (
    !user ||
    user.deletedAt ||
    user.role !== "superadmin" ||
    !isTotpConfigured()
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

export async function beginTotpEnrollment() {
  const context = await pendingSuperadmin();
  if (!context) redirect("/login?error=2fa-unavailable");
  const { user } = context;

  if (user.totpEnabledAt) redirect("/login/2fa");

  if (!user.totpSecret) {
    const secret = generateTotpSecret();
    await prisma.user.update({
      where: { id: user.id },
      data: { totpSecret: encryptTotpSecret(secret) },
    });
    await audit(user, "auth.2fa_setup_started");
  }

  redirect("/login/2fa");
}

export async function verifyTotpLogin(
  _previous: TotpState,
  formData: FormData,
): Promise<TotpState> {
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
  const recoveryCode = String(formData.get("recovery") ?? "").trim();
  const enrolling = !user.totpEnabledAt;

  if (enrolling) {
    if (!user.totpSecret) {
      return {
        status: "error",
        message: "Start authenticator setup before entering a code.",
      };
    }
    if (!/^\d{6}$/.test(code)) {
      return { status: "error", message: "Enter the 6-digit code." };
    }

    let secret: string;
    try {
      secret = decryptTotpSecret(user.totpSecret);
    } catch {
      return {
        status: "error",
        message: "The authenticator secret could not be read. Contact support.",
      };
    }

    if (!verifyTotpCode(secret, code)) {
      await audit(user, "auth.2fa_failed", { method: "totp", phase: "setup" });
      return { status: "error", message: "That code is incorrect." };
    }

    const recoveryCodes = generateRecoveryCodes();
    await prisma.user.update({
      where: { id: user.id },
      data: {
        totpEnabledAt: new Date(),
        totpRecoveryCodes: hashRecoveryCodes(recoveryCodes),
      },
    });

    await createSession(user.id);
    await clearPending2faCookie();
    await audit(user, "auth.2fa_enabled", { method: "totp" });
    await notifyOps("admin_login", {
      email: user.email,
      method: "totp_enrollment",
    });
    redirect(pending.next);
  }

  if (recoveryCode) {
    const hashes = Array.isArray(user.totpRecoveryCodes)
      ? (user.totpRecoveryCodes as string[])
      : [];
    const result = consumeRecoveryCode(recoveryCode, hashes);
    if (!result.ok) {
      await audit(user, "auth.2fa_failed", {
        method: "recovery_code",
      });
      return { status: "error", message: "That recovery code is invalid." };
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { totpRecoveryCodes: result.remaining },
    });
    await createSession(user.id);
    await clearPending2faCookie();
    await audit(user, "auth.2fa_success", { method: "recovery_code" });
    await notifyOps("admin_login", {
      email: user.email,
      method: "recovery_code",
    });
    redirect(pending.next);
  }

  if (!user.totpSecret) {
    redirect("/login/2fa");
  }

  let secret: string;
  try {
    secret = decryptTotpSecret(user.totpSecret);
  } catch {
    return {
      status: "error",
      message: "The authenticator secret could not be read. Contact support.",
    };
  }

  if (!/^\d{6}$/.test(code) || !verifyTotpCode(secret, code)) {
    await audit(user, "auth.2fa_failed", { method: "totp" });
    return { status: "error", message: "That code is incorrect." };
  }

  await createSession(user.id);
  await clearPending2faCookie();
  await audit(user, "auth.2fa_success", { method: "totp" });
  await notifyOps("admin_login", { email: user.email, method: "totp" });
  redirect(pending.next);
}
