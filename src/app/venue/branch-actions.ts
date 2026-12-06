"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  BRANCH_COOKIE,
  getBranchesForProfile,
  getCurrentProfile,
} from "@/lib/auth";
import { recordAuditEvent } from "@/lib/audit-log";
import { secureCookies } from "@/lib/cookie-security";

export type BranchActionResult =
  | { ok: true }
  | { ok: false; error: string };

export async function switchBranch(
  branchId: string,
): Promise<BranchActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, error: "Sign in to change branches." };
  }

  const branches = await getBranchesForProfile(profile);
  const branch = branches.find((entry) => entry.id === branchId);
  if (!branch) {
    return { ok: false, error: "You don't have access to that branch." };
  }

  const cookieStore = await cookies();
  cookieStore.set(BRANCH_COOKIE, branch.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: await secureCookies(),
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  await recordAuditEvent({
    actor: profile,
    venueId: branch.venueId,
    action: "branch.switched",
    entityType: "branch",
    entityId: branch.id,
    metadata: { branchName: branch.name },
  });

  revalidatePath("/venue", "layout");
  revalidatePath("/venue");
  revalidatePath("/venue/kitchen");
  revalidatePath("/venue/menu");
  revalidatePath("/venue/team");
  revalidatePath("/venue/settings");

  return { ok: true };
}
