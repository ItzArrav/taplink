import "server-only";

import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { secureCookies } from "@/lib/cookie-security";
import { clientIpFromHeaders } from "@/lib/device";
import { getRequestContext } from "@/lib/request-context";
import {
  hasProfileVenuePermission,
  hasStaffPermission,
  isStaffRole,
  normalizeStaffPermissions,
  staffLandingPath,
} from "@/lib/staff";
import type {
  ProfileRow,
  StaffPermission,
} from "@/types/database";

export const SESSION_COOKIE = "taplink_session";
export const BRANCH_COOKIE = "taplink_branch";
const SESSION_TTL_DAYS = 30;
const SESSION_IDLE_DAYS = Math.max(
  1,
  Number(process.env.SESSION_IDLE_DAYS ?? "7") || 7,
);
const SESSION_TOUCH_SECONDS = 300;
const MAGIC_LINK_TTL_MINUTES = 15;

export type AuthUser = {
  id: string;
  email: string;
};

function randomToken() {
  return randomBytes(32).toString("hex");
}

async function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: await secureCookies(),
    path: "/",
    expires: expiresAt,
  };
}

type SessionUserRow = {
  id: string;
  email: string;
  role: string;
  createdAt: Date;
  deletedAt: Date | null;
  staffProfile: {
    id: string;
    venueId: string | null;
    name: string;
    role: string;
    permissions: unknown;
    active: boolean;
  } | null;
};

type SessionProfile = {
  user: AuthUser;
  profile: ProfileRow | null;
};

function toProfileRow(user: SessionUserRow): ProfileRow | null {
  if (user.role === "staff") {
    const staff = user.staffProfile;
    if (!staff || !staff.active) return null;
    return {
      id: user.id,
      role: "staff",
      email: user.email,
      name: staff.name,
      staff_id: staff.id,
      venue_id: staff.venueId,
      staff_role: isStaffRole(staff.role) ? staff.role : null,
      permissions: normalizeStaffPermissions(staff.permissions),
      created_at: user.createdAt.toISOString(),
    };
  }

  return {
    id: user.id,
    role:
      user.role === "superadmin"
        ? "superadmin"
        : user.role === "reseller"
          ? "reseller"
          : "owner",
    email: user.email,
    name: null,
    staff_id: null,
    venue_id: null,
    staff_role: null,
    permissions: [],
    created_at: user.createdAt.toISOString(),
  };
}

/**
 * One cached lookup per request loads the session, user and staff profile in
 * a single query, so layouts and pages share one auth round-trip.
 */
const getSessionProfile = cache(async (): Promise<SessionProfile | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { token },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          role: true,
          createdAt: true,
          deletedAt: true,
          staffProfile: {
            select: {
              id: true,
              venueId: true,
              name: true,
              role: true,
              permissions: true,
              active: true,
            },
          },
        },
      },
    },
  });

  const now = new Date();
  if (!session || session.expiresAt < now) return null;

  if (session.user.deletedAt) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  const idleCutoff = new Date(
    now.getTime() - SESSION_IDLE_DAYS * 24 * 60 * 60 * 1000,
  );
  if (session.lastSeenAt < idleCutoff) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  if (session.user.role === "staff" && !session.user.staffProfile?.active) {
    return null;
  }

  if (now.getTime() - session.lastSeenAt.getTime() > SESSION_TOUCH_SECONDS * 1000) {
    await prisma.session
      .update({
        where: { id: session.id },
        data: { lastSeenAt: now },
      })
      .catch(() => {});
  }

  return {
    user: { id: session.user.id, email: session.user.email },
    profile: toProfileRow(session.user),
  };
});

export async function getAuthUser(): Promise<AuthUser | null> {
  const session = await getSessionProfile();
  return session?.user ?? null;
}

export async function getCurrentProfile(): Promise<ProfileRow | null> {
  const session = await getSessionProfile();
  return session?.profile ?? null;
}

export async function requireProfile(): Promise<{
  user: AuthUser;
  profile: ProfileRow;
}> {
  const user = await getAuthUser();
  if (!user) redirect("/login");

  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?error=profile-unavailable");
  if (profile.role === "staff") {
    redirect(staffLandingPath(profile.permissions));
  }

  return { user, profile };
}

export async function requireAdminProfile(): Promise<ProfileRow> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/admin/login");
  if (profile.role !== "superadmin") redirect("/dashboard?error=admin-only");

  // Optional network allowlist for the superadmin area.
  const allowed = (process.env.ADMIN_ALLOWED_IPS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  if (allowed.length > 0) {
    const headerStore = await headers();
    const ip = clientIpFromHeaders(headerStore);
    if (!allowed.includes(ip)) {
      redirect("/dashboard?error=admin-ip");
    }
  }

  return profile;
}

export function hasVenuePermission(
  profile: ProfileRow,
  permission: StaffPermission,
) {
  return hasProfileVenuePermission(profile, permission);
}

export async function getActiveBranchId(): Promise<string | null> {
  const cookieStore = await cookies();
  const value = cookieStore.get(BRANCH_COOKIE)?.value?.trim();
  return value && value.length <= 64 ? value : null;
}

/**
 * Resolve the branch (and therefore the venue) for a profile. The branch id
 * always comes from a server-verified cookie or the staff record — never from
 * an unverified client-supplied value.
 */
export const getVenueForProfile = cache(async (profile: ProfileRow) => {
  const requestedBranchId = await getActiveBranchId();

  if (profile.role === "staff") {
    if (!profile.venue_id) return null;

    const ownVenue = await prisma.venue.findFirst({
      where: { id: profile.venue_id },
      orderBy: { createdAt: "asc" },
    });
    if (!ownVenue) return null;

    if (requestedBranchId && ownVenue.branchId === requestedBranchId) {
      return ownVenue;
    }
    return ownVenue;
  }

  const baseWhere =
    profile.role === "superadmin" ? {} : { ownerId: profile.id };

  if (requestedBranchId) {
    const requested = await prisma.venue.findFirst({
      where: { ...baseWhere, branchId: requestedBranchId },
      orderBy: { createdAt: "asc" },
    });
    if (requested) return requested;
  }

  return prisma.venue.findFirst({
    where: baseWhere,
    orderBy: { createdAt: "asc" },
  });
});

export type BranchOption = {
  id: string;
  name: string;
  slug: string;
  venueId: string;
  venueName: string;
};

export async function getBranchesForProfile(
  profile: ProfileRow,
): Promise<BranchOption[]> {
  const where =
    profile.role === "staff"
      ? { id: profile.venue_id ?? "__none__" }
      : profile.role === "superadmin"
        ? {}
        : { ownerId: profile.id };

  const venues = await prisma.venue.findMany({
    where,
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      branchId: true,
      branch: { select: { id: true, name: true, slug: true } },
    },
  });

  return venues
    .filter((venue) => venue.branch)
    .map((venue) => ({
      id: venue.branch!.id,
      name: venue.branch!.name,
      slug: venue.branch!.slug,
      venueId: venue.id,
      venueName: venue.name,
    }));
}

export async function canAccessVenue(
  profile: ProfileRow,
  venueId: string,
  permission: StaffPermission | readonly StaffPermission[],
) {
  if (profile.role === "superadmin") return true;

  const permissions = Array.isArray(permission) ? permission : [permission];

  if (profile.role === "staff") {
    return (
      profile.venue_id === venueId &&
      permissions.some((entry) => hasStaffPermission(profile.permissions, entry))
    );
  }

  const venue = await prisma.venue.findFirst({
    where: { id: venueId, ownerId: profile.id },
    select: { id: true },
  });

  return Boolean(venue);
}

export async function createSession(userId: string) {
  const expiresAt = new Date(
    Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  );
  const token = randomToken();
  const context = await getRequestContext();

  await prisma.session.create({
    data: {
      userId,
      token,
      expiresAt,
      ipAddress: context.ip,
      userAgent: context.userAgent,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(
    SESSION_COOKIE,
    token,
    await sessionCookieOptions(expiresAt),
  );

  return token;
}

export async function destroyCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return;

  await prisma.session.deleteMany({ where: { token } });
  cookieStore.delete(SESSION_COOKIE);
}

export async function getCurrentSessionToken() {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE)?.value ?? null;
}

export async function listSessionsForUser(userId: string) {
  return prisma.session.findMany({
    where: { userId, expiresAt: { gt: new Date() } },
    orderBy: { lastSeenAt: "desc" },
    select: {
      id: true,
      createdAt: true,
      lastSeenAt: true,
      expiresAt: true,
      ipAddress: true,
      userAgent: true,
    },
  });
}

export async function revokeOtherSessions(userId: string) {
  const token = await getCurrentSessionToken();
  const result = await prisma.session.deleteMany({
    where: {
      userId,
      ...(token ? { token: { not: token } } : {}),
    },
  });
  return result.count;
}

export async function revokeSessionForUser(
  userId: string,
  sessionId: string,
) {
  const result = await prisma.session.deleteMany({
    where: { id: sessionId, userId },
  });
  return result.count;
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function createMagicLink(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const expiresAt = new Date(Date.now() + MAGIC_LINK_TTL_MINUTES * 60 * 1000);
  const token = randomToken();

  // At most one active link per email: invalidate older unused links first.
  await prisma.magicLink.updateMany({
    where: { email: normalizedEmail, usedAt: null },
    data: { usedAt: new Date() },
  });

  await prisma.magicLink.create({
    data: {
      email: normalizedEmail,
      token,
      expiresAt,
    },
  });

  return {
    token,
    expiresAt,
    url: `/auth/callback?token=${token}`,
  };
}

export async function consumeMagicLink(token: string) {
  const magicLink = await prisma.magicLink.findUnique({
    where: { token },
  });

  if (!magicLink) return null;
  if (magicLink.usedAt || magicLink.expiresAt < new Date()) return null;

  const email = magicLink.email.trim().toLowerCase();

  const user = await prisma.user.upsert({
    where: { email },
    create: {
      email,
      role: "owner",
    },
    update: {},
  });

  await prisma.magicLink.update({
    where: { id: magicLink.id },
    data: { usedAt: new Date() },
  });

  // Superadmin sign-in must pass a second factor before a session exists.
  if (user.role === "superadmin") {
    return user;
  }

  await createSession(user.id);
  return user;
}
