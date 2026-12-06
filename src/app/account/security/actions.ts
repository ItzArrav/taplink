"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { recordAuditEvent } from "@/lib/audit-log";
import {
  getCurrentProfile,
  getCurrentSessionToken,
  revokeOtherSessions,
  revokeSessionForUser,
} from "@/lib/auth";
import { prisma } from "@/lib/db";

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
