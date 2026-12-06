"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  canAccessVenue,
  getCurrentProfile,
  getVenueForProfile,
  hasVenuePermission,
} from "@/lib/auth";
import { recordAuditEvent } from "@/lib/audit-log";
import { prisma } from "@/lib/db";
import { LinkInputError, resolveGoogleReviewDestination } from "@/lib/links";
import { createShortLink } from "@/lib/short-links";
import { publishMenuAvailability } from "@/lib/aggregators";

export type SettingsResult = { ok: true } | { ok: false; error: string };

async function requireSettingsVenue() {
  const profile = await getCurrentProfile();
  if (!profile || !hasVenuePermission(profile, "menu")) return null;
  const venue = await getVenueForProfile(profile);
  if (!venue) return null;
  if (!(await canAccessVenue(profile, venue.id, ["menu"]))) return null;
  return { profile, venue };
}

const venueSettingsSchema = z.object({
  upiVpa: z.string().trim().max(120).optional().default(""),
  googleReviewUrl: z.string().trim().max(2048).optional().default(""),
});

export async function saveVenueSettings(input: unknown): Promise<SettingsResult> {
  const parsed = venueSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Check the venue settings and try again." };
  }

  const access = await requireSettingsVenue();
  if (!access) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  let googleReviewUrl: string | null = null;
  if (parsed.data.googleReviewUrl) {
    try {
      googleReviewUrl = resolveGoogleReviewDestination(
        parsed.data.googleReviewUrl,
      );
    } catch (error) {
      return {
        ok: false,
        error:
          error instanceof LinkInputError
            ? error.message
            : "Enter a valid Google review link or Place ID.",
      };
    }
  }

  try {
    await prisma.venue.update({
      where: { id: access.venue.id },
      data: {
        upiVpa: parsed.data.upiVpa || null,
        googleReviewUrl,
      },
    });
  } catch (error) {
    console.error("Save venue settings failed", error);
    return { ok: false, error: "Those settings could not be saved." };
  }

  await recordAuditEvent({
    actor: access.profile,
    venueId: access.venue.id,
    action: "venue.settings.updated",
    entityType: "venue",
    entityId: access.venue.id,
    metadata: {
      upiConfigured: Boolean(parsed.data.upiVpa),
      googleReviewConfigured: Boolean(googleReviewUrl),
    },
  });

  revalidatePath("/venue/settings");
  revalidatePath("/venue");
  revalidatePath("/menu");
  return { ok: true };
}

const shortLinkSchema = z.object({
  label: z.string().trim().max(120).optional().default(""),
  slug: z.string().trim().max(48).optional().default(""),
  targetUrl: z.string().trim().max(2048).optional().default(""),
  tableId: z.string().uuid().optional().or(z.literal("")),
});

export async function createShortLinkAction(
  input: unknown,
): Promise<SettingsResult> {
  const parsed = shortLinkSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Check the link details and try again." };
  }

  const access = await requireSettingsVenue();
  if (!access) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  const tableId = parsed.data.tableId || null;
  if (tableId) {
    const table = await prisma.venueTable.findFirst({
      where: { id: tableId, venueId: access.venue.id },
      select: { id: true },
    });
    if (!table) {
      return { ok: false, error: "Pick a table from this venue." };
    }
  }

  const result = await createShortLink({
    venueId: access.venue.id,
    branchId: access.venue.branchId,
    tableId,
    label: parsed.data.label,
    customSlug: parsed.data.slug,
    targetUrl: tableId ? null : parsed.data.targetUrl,
  });

  if (!result.ok) {
    return {
      ok: false,
      error:
        result.error === "invalid_url"
          ? "Enter a valid http(s) destination URL."
          : result.error === "invalid_slug"
            ? "Use 3–48 lowercase letters, numbers, or dashes."
            : result.error === "table_not_found"
              ? "That table could not be found."
              : "That link could not be created.",
    };
  }

  await recordAuditEvent({
    actor: access.profile,
    venueId: access.venue.id,
    action: "short_link.created",
    entityType: "short_link",
    entityId: result.link.id,
    metadata: {
      slug: result.link.slug,
      tableId: result.link.tableId,
      hasTargetUrl: Boolean(result.link.targetUrl),
    },
  });

  revalidatePath("/venue/settings");
  return { ok: true };
}

export async function setShortLinkActive(
  id: string,
  active: boolean,
): Promise<SettingsResult> {
  const access = await requireSettingsVenue();
  if (!access) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  const link = await prisma.shortLink.findFirst({
    where: { id, venueId: access.venue.id },
    select: { id: true },
  });
  if (!link) return { ok: false, error: "That link could not be found." };

  await prisma.shortLink.update({
    where: { id: link.id },
    data: { active: Boolean(active) },
  });

  await recordAuditEvent({
    actor: access.profile,
    venueId: access.venue.id,
    action: "short_link.status.updated",
    entityType: "short_link",
    entityId: link.id,
    metadata: { active: Boolean(active) },
  });

  revalidatePath("/venue/settings");
  return { ok: true };
}

export async function deleteShortLink(id: string): Promise<SettingsResult> {
  const access = await requireSettingsVenue();
  if (!access) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  const link = await prisma.shortLink.findFirst({
    where: { id, venueId: access.venue.id },
    select: { id: true },
  });
  if (!link) return { ok: false, error: "That link could not be found." };

  await prisma.shortLink.delete({ where: { id: link.id } });

  await recordAuditEvent({
    actor: access.profile,
    venueId: access.venue.id,
    action: "short_link.deleted",
    entityType: "short_link",
    entityId: link.id,
  });

  revalidatePath("/venue/settings");
  return { ok: true };
}

export async function syncAggregatorMenuNow(): Promise<SettingsResult> {
  const access = await requireSettingsVenue();
  if (!access) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  await publishMenuAvailability(access.venue.id).catch((error) => {
    console.error("Menu sync failed", error);
  });

  await recordAuditEvent({
    actor: access.profile,
    venueId: access.venue.id,
    action: "aggregator.menu_sync.requested",
    entityType: "venue",
    entityId: access.venue.id,
  });

  return { ok: true };
}
