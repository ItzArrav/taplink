"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { recordAuditEvent } from "@/lib/audit-log";
import {
  SESSION_COOKIE,
  getCurrentProfile,
  getCurrentSessionToken,
  revokeOtherSessions,
  revokeSessionForUser,
  verifyPassword,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { notifyOps } from "@/lib/ops-alerts";
import {
  isRazorpayConfigured,
  createRazorpayClient,
} from "@/lib/billing/razorpay";
import { generateRecoveryCodes, hashRecoveryCodes } from "@/lib/totp";

export type SessionActionResult =
  | { ok: true; count?: number }
  | { ok: false; error: string };

const sessionIdSchema = z.string().uuid();

async function currentSessionId() {
  const token = await getCurrentSessionToken();
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { token },
    select: { id: true },
  });
  return session?.id ?? null;
}

export async function revokeOtherSessionsAction(): Promise<SessionActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Sign in to manage sessions." };

  try {
    const count = await revokeOtherSessions(profile.id);
    await recordAuditEvent({
      actor: profile,
      action: "session.others_revoked",
      entityType: "session",
      metadata: { count },
    });
    revalidatePath("/account/security");
    return { ok: true, count };
  } catch (error) {
    console.error("Revoke other sessions failed", error);
    return { ok: false, error: "Other sessions could not be signed out." };
  }
}

export async function revokeSessionAction(
  sessionId: string,
): Promise<SessionActionResult> {
  const parsed = sessionIdSchema.safeParse(sessionId);
  if (!parsed.success) {
    return { ok: false, error: "Invalid session." };
  }

  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Sign in to manage sessions." };

  const current = await currentSessionId();
  if (current === parsed.data) {
    return {
      ok: false,
      error: "Use Sign out to end the session you are currently using.",
    };
  }

  try {
    const count = await revokeSessionForUser(profile.id, parsed.data);
    if (!count) return { ok: false, error: "That session was not found." };

    await recordAuditEvent({
      actor: profile,
      action: "session.revoked",
      entityType: "session",
      entityId: parsed.data,
    });
    revalidatePath("/account/security");
    return { ok: true, count };
  } catch (error) {
    console.error("Revoke session failed", error);
    return { ok: false, error: "That session could not be signed out." };
  }
}

export type RecoveryCodesResult =
  | { ok: true; codes: string[] }
  | { ok: false; error: string };

export async function regenerateRecoveryCodesAction(): Promise<RecoveryCodesResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Sign in to manage security." };
  if (profile.role !== "superadmin") {
    return { ok: false, error: "Recovery codes are only for superadmins." };
  }

  const user = await prisma.user.findUnique({
    where: { id: profile.id },
    select: { totpEnabledAt: true, deletedAt: true },
  });
  if (!user || user.deletedAt || !user.totpEnabledAt) {
    return { ok: false, error: "Enable two-factor authentication first." };
  }

  const codes = generateRecoveryCodes();
  await prisma.user.update({
    where: { id: profile.id },
    data: { totpRecoveryCodes: hashRecoveryCodes(codes) },
  });
  await recordAuditEvent({
    actor: profile,
    action: "auth.recovery_codes_regenerated",
    entityType: "user",
    entityId: profile.id,
    metadata: { count: codes.length },
  });
  revalidatePath("/account/security");
  return { ok: true, codes };
}

export type DeleteAccountState =
  | { status: "idle" }
  | { status: "error"; message: string };

export async function deleteAccountAction(
  _previous: DeleteAccountState,
  formData: FormData,
): Promise<DeleteAccountState> {
  const profile = await getCurrentProfile();
  if (!profile) return { status: "error", message: "Sign in first." };
  if (profile.role === "superadmin") {
    return {
      status: "error",
      message: "A superadmin account cannot be self-deleted. Transfer the role first.",
    };
  }
  if (profile.role === "staff") {
    return {
      status: "error",
      message: "Ask the venue owner to remove your staff profile.",
    };
  }

  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "").trim();
  if (confirmation !== "DELETE") {
    return {
      status: "error",
      message: 'Type DELETE in capitals to confirm.',
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: profile.id },
    select: { email: true, passwordHash: true, deletedAt: true },
  });
  if (!user || user.deletedAt || !user.passwordHash) {
    return { status: "error", message: "This account cannot be deleted here." };
  }
  if (!password || !(await verifyPassword(password, user.passwordHash))) {
    return { status: "error", message: "Password is incorrect." };
  }

  const workspaces = await prisma.workspace.findMany({
    where: { ownerId: profile.id },
    select: {
      id: true,
      subscription: {
        select: {
          id: true,
          status: true,
          razorpaySubscriptionId: true,
        },
      },
    },
  });

  for (const workspace of workspaces) {
    const subscription = workspace.subscription;
    if (
      subscription?.razorpaySubscriptionId &&
      (subscription.status === "active" || subscription.status === "past_due")
    ) {
      if (!isRazorpayConfigured()) {
        return {
          status: "error",
          message:
            "Cancel the active subscription with support before deleting the account.",
        };
      }
      try {
        const client = createRazorpayClient();
        await client.subscriptions.cancel(
          subscription.razorpaySubscriptionId,
          0,
        );
      } catch (error) {
        console.error("Razorpay subscription cancel failed", error);
        return {
          status: "error",
          message:
            "The active subscription could not be cancelled. Contact support before deleting.",
        };
      }
    }
  }

  const venues = await prisma.venue.findMany({
    where: { ownerId: profile.id },
    select: { id: true },
  });
  const venueIds = venues.map((venue) => venue.id);
  const workspaceIds = workspaces.map((workspace) => workspace.id);
  const now = new Date();

  try {
    await prisma.$transaction([
      prisma.guestSession.updateMany({
        where: { venueId: { in: venueIds }, status: "open" },
        data: { status: "closed", closedAt: now },
      }),
      prisma.venueStaff.updateMany({
        where: { venueId: { in: venueIds } },
        data: { active: false },
      }),
      prisma.venue.updateMany({
        where: { ownerId: profile.id },
        data: { acceptingOrders: false },
      }),
      prisma.card.updateMany({
        where: {
          OR: [
            { ownerId: profile.id },
            { resellerId: profile.id, ownerId: null },
          ],
        },
        data: { status: "disabled", ownerId: null },
      }),
      prisma.subscription.updateMany({
        where: { workspaceId: { in: workspaceIds } },
        data: { status: "cancelled" },
      }),
      prisma.session.deleteMany({ where: { userId: profile.id } }),
      prisma.magicLink.deleteMany({ where: { email: user.email } }),
      prisma.user.update({
        where: { id: profile.id },
        data: {
          email: `deleted+${profile.id}@taplink.invalid`,
          passwordHash: null,
          totpSecret: null,
          totpEnabledAt: null,
          totpRecoveryCodes: Prisma.DbNull,
          deletedAt: now,
        },
      }),
    ]);
  } catch (error) {
    console.error("Account deletion failed", error);
    return {
      status: "error",
      message: "The account could not be deleted. Nothing was changed.",
    };
  }

  await recordAuditEvent({
    actor: profile,
    action: "account.deleted",
    entityType: "user",
    entityId: profile.id,
    metadata: { venues: venueIds.length, cards: "disabled" },
  });
  await notifyOps("account_deleted", { userId: profile.id });

  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/?account_deleted=1");
}