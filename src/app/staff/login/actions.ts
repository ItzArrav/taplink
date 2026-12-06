"use server";

import type { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { createSession, verifyPassword } from "@/lib/auth";
import { recordAuditEvent } from "@/lib/audit-log";
import { prisma } from "@/lib/db";
import { checkRateLimit, hashRateLimitKey } from "@/lib/rate-limit";
import { getRequestContext } from "@/lib/request-context";
import { sanitizeNextPath } from "@/lib/safe-next";
import {
  canStaffAccessPath,
  normalizeStaffPermissions,
  staffLandingPath,
} from "@/lib/staff";
import {
  firstZodError,
  staffLoginSchema,
} from "@/lib/validation";

export type StaffLoginState =
  | { status: "idle" }
  | { status: "error"; message: string };

export async function signInStaff(
  _previous: StaffLoginState,
  formData: FormData,
): Promise<StaffLoginState> {
  const parsed = staffLoginSchema.safeParse({
    identifier: formData.get("identifier"),
    credential: formData.get("credential"),
    next: formData.get("next") ?? "/venue",
  });

  if (!parsed.success) {
    return { status: "error", message: firstZodError(parsed.error) };
  }

  const identifier = parsed.data.identifier.trim();
  const email = identifier.toLowerCase();
  const phone = identifier.replace(/[^\d+]/g, "");
  const context = await getRequestContext();
  const rateKey = hashRateLimitKey(identifier.toLowerCase());

  const [ipRate, identifierRate] = await Promise.all([
    checkRateLimit(`staff-login:ip:${hashRateLimitKey(context.ip)}`, {
      limit: 30,
      windowSeconds: 600,
      prefix: "staff-login",
    }),
    checkRateLimit(`staff-login:id:${rateKey}`, {
      limit: 8,
      windowSeconds: 600,
      prefix: "staff-login",
    }),
  ]);

  if (!ipRate.success || !identifierRate.success) {
    const retry = Math.max(
      ipRate.retryAfterSeconds ?? 1,
      identifierRate.retryAfterSeconds ?? 1,
    );
    return {
      status: "error",
      message: `Too many sign-in attempts. Try again in ${retry} seconds.`,
    };
  }

  let staff: Prisma.VenueStaffGetPayload<{
    include: { user: true };
  }> | null = null;

  try {
    staff = await prisma.venueStaff.findFirst({
      where: {
        active: true,
        OR: [
          { email },
          { phone: identifier },
          ...(phone !== identifier ? [{ phone }] : []),
        ],
      },
      include: { user: true },
      orderBy: { createdAt: "asc" },
    });
  } catch (error) {
    console.error("Staff sign-in lookup failed", error);
    return {
      status: "error",
      message: "Something went wrong. Please try again.",
    };
  }

  if (!staff || !staff.user) {
    await recordAuditEvent({
      action: "staff.login.failed",
      entityType: "auth",
      metadata: {
        identifierType: identifier.includes("@") ? "email" : "phone",
        reason: "not_found",
      },
    });
    return {
      status: "error",
      message: "Email, mobile number, password, or PIN is incorrect.",
    };
  }

  const passwordValid = staff.user.passwordHash
    ? await verifyPassword(parsed.data.credential, staff.user.passwordHash)
    : false;
  const pinValid = staff.pinHash
    ? await verifyPassword(parsed.data.credential, staff.pinHash)
    : false;

  if (!passwordValid && !pinValid) {
    await recordAuditEvent({
      actor: { id: staff.user.id, email: staff.user.email, role: "staff" },
      venueId: staff.venueId,
      action: "staff.login.failed",
      entityType: "auth",
      entityId: staff.id,
      metadata: { reason: "invalid_credential" },
    });
    return {
      status: "error",
      message: "Email, mobile number, password, or PIN is incorrect.",
    };
  }

  const permissions = normalizeStaffPermissions(staff.permissions);
  const requestedNext = sanitizeNextPath(
    parsed.data.next,
    staffLandingPath(permissions),
  );
  const next = canStaffAccessPath(permissions, requestedNext)
    ? requestedNext
    : staffLandingPath(permissions);

  try {
    await createSession(staff.user.id);
  } catch (error) {
    console.error("Staff sign-in session failed", error);
    return {
      status: "error",
      message: "Something went wrong. Please try again.",
    };
  }

  await recordAuditEvent({
    actor: { id: staff.user.id, email: staff.user.email, role: "staff" },
    venueId: staff.venueId,
    action: "staff.login.succeeded",
    entityType: "auth",
    entityId: staff.id,
    metadata: { role: staff.role, permissions },
  });

  redirect(next);
}
