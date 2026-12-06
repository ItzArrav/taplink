"use server";

import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import {
  getCurrentProfile,
  getVenueForProfile,
  hasVenuePermission,
  hashPassword,
} from "@/lib/auth";
import { recordAuditEvent } from "@/lib/audit-log";
import { prisma } from "@/lib/db";
import { staffMemberSchema, uuidSchema } from "@/lib/dine-validation";
import { normalizeStaffPermissions } from "@/lib/staff";

export type StaffTeamResult = { ok: true } | { ok: false; error: string };

function failure(error: unknown, fallback: string): StaffTeamResult {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    return { ok: false, error: "That email is already in use." };
  }
  console.error("Staff team action failed", error);
  return { ok: false, error: fallback };
}

async function getManagedVenue() {
  const profile = await getCurrentProfile();
  if (!profile || !hasVenuePermission(profile, "team")) return null;

  return getVenueForProfile(profile);
}

function revalidateTeam() {
  revalidatePath("/venue/team");
  revalidatePath("/venue");
}

export async function saveStaffMember(
  input: unknown,
): Promise<StaffTeamResult> {
  const parsed = staffMemberSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Check the name, contact, and role." };
  }

  const venue = await getManagedVenue();
  if (!venue) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  const email = parsed.data.email.trim().toLowerCase();
  const phone = parsed.data.phone.trim();
  if (!email && !phone) {
    return { ok: false, error: "Add an email or mobile number for sign-in." };
  }

  const passwordHash = parsed.data.password
    ? await hashPassword(parsed.data.password)
    : null;
  const pinHash = parsed.data.pin ? await hashPassword(parsed.data.pin) : null;
  let entityId = parsed.data.id ?? null;
  let accessChanged = false;

  try {
    if (parsed.data.id) {
      const member = await prisma.venueStaff.findFirst({
        where: { id: parsed.data.id, venueId: venue.id },
        include: { user: true },
      });
      if (!member) {
        return { ok: false, error: "That staff member could not be found." };
      }

      const previousPermissions = normalizeStaffPermissions(
        member.permissions,
      )
        .slice()
        .sort()
        .join(",");
      const nextPermissions = parsed.data.permissions.slice().sort().join(",");
      accessChanged =
        member.role !== parsed.data.role ||
        previousPermissions !== nextPermissions;
      const credentialsChanged = Boolean(passwordHash || pinHash);
      const emailChanged = Boolean(
        email && email !== member.email && email !== member.user?.email,
      );
      const shouldRevokeSessions =
        !parsed.data.active ||
        accessChanged ||
        credentialsChanged ||
        emailChanged;

      const nextEmail = email || member.email || member.user?.email || null;
      if (!nextEmail && !phone) {
        return {
          ok: false,
          error: "Add an email or mobile number for sign-in.",
        };
      }

      if (!member.user && !passwordHash && !pinHash) {
        return {
          ok: false,
          error: "Set a password or PIN to activate this account.",
        };
      }

      await prisma.$transaction(async (tx) => {
        let userId = member.userId;

        if (member.user) {
          await tx.user.update({
            where: { id: member.user.id },
            data: {
              email: nextEmail || member.user.email,
              role: "staff",
              ...(passwordHash ? { passwordHash } : {}),
            },
          });
        } else {
          const user = await tx.user.create({
            data: {
              email:
                nextEmail || `staff-${randomUUID()}@staff.taplink.local`,
              passwordHash,
              role: "staff",
            },
          });
          userId = user.id;
        }

        await tx.venueStaff.update({
          where: { id: member.id },
          data: {
            userId,
            name: parsed.data.name,
            email: email || member.email,
            phone: phone || member.phone,
            role: parsed.data.role,
            permissions: parsed.data.permissions,
            ...(pinHash ? { pinHash } : {}),
            active: parsed.data.active,
          },
        });

        if (shouldRevokeSessions && userId) {
          await tx.session.deleteMany({ where: { userId } });
        }
      });
      entityId = member.id;
    } else {
      if (!passwordHash && !pinHash) {
        return {
          ok: false,
          error: "Set a password or PIN for the new staff account.",
        };
      }

      await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: email || `staff-${randomUUID()}@staff.taplink.local`,
            passwordHash,
            role: "staff",
          },
        });

        const created = await tx.venueStaff.create({
          data: {
            venueId: venue.id,
            userId: user.id,
            name: parsed.data.name,
            email: email || null,
            phone: phone || null,
            role: parsed.data.role,
            permissions: parsed.data.permissions,
            pinHash,
            active: parsed.data.active,
          },
        });
        entityId = created.id;
      });
    }
  } catch (error) {
    return failure(error, "That staff member could not be saved.");
  }

  const profile = await getCurrentProfile();
  if (profile) {
    await recordAuditEvent({
      actor: profile,
      venueId: venue.id,
      action: parsed.data.id ? "staff.updated" : "staff.created",
      entityType: "venue_staff",
      entityId,
      metadata: {
        role: parsed.data.role,
        permissions: parsed.data.permissions,
        active: parsed.data.active,
        accessChanged,
        credentialsChanged: Boolean(passwordHash || pinHash),
      },
    });
  }

  revalidateTeam();
  return { ok: true };
}

export async function deleteStaffMember(
  staffId: string,
): Promise<StaffTeamResult> {
  const parsed = uuidSchema.safeParse(staffId);
  if (!parsed.success) {
    return { ok: false, error: "Invalid staff member." };
  }

  const venue = await getManagedVenue();
  if (!venue) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  try {
    const member = await prisma.venueStaff.findFirst({
      where: { id: parsed.data, venueId: venue.id },
      include: { user: true },
    });
    if (!member) {
      return { ok: false, error: "That staff member could not be found." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.venueStaff.delete({ where: { id: member.id } });
      if (member.user && member.user.role === "staff") {
        await tx.user.delete({ where: { id: member.user.id } });
      }
    });

    const profile = await getCurrentProfile();
    if (profile) {
      await recordAuditEvent({
        actor: profile,
        venueId: venue.id,
        action: "staff.deleted",
        entityType: "venue_staff",
        entityId: member.id,
        metadata: { email: member.email, role: member.role },
      });
    }
  } catch (error) {
    return failure(error, "That staff member could not be removed.");
  }

  revalidateTeam();
  return { ok: true };
}

export async function setStaffActive(
  staffId: string,
  active: boolean,
): Promise<StaffTeamResult> {
  const parsed = uuidSchema.safeParse(staffId);
  if (!parsed.success) {
    return { ok: false, error: "Invalid staff member." };
  }

  const venue = await getManagedVenue();
  if (!venue) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  try {
    const member = await prisma.venueStaff.findFirst({
      where: { id: parsed.data, venueId: venue.id },
      select: { id: true, userId: true },
    });
    if (!member) {
      return { ok: false, error: "That staff member could not be found." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.venueStaff.update({
        where: { id: member.id },
        data: { active },
      });
      if (!active && member.userId) {
        await tx.session.deleteMany({ where: { userId: member.userId } });
      }
    });

    const profile = await getCurrentProfile();
    if (profile) {
      await recordAuditEvent({
        actor: profile,
        venueId: venue.id,
        action: active ? "staff.activated" : "staff.deactivated",
        entityType: "venue_staff",
        entityId: member.id,
        metadata: { active },
      });
    }
  } catch (error) {
    return failure(error, "That staff status could not be updated.");
  }

  revalidateTeam();
  return { ok: true };
}
