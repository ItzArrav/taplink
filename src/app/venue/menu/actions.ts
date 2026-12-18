"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import {
  getCurrentProfile,
  getVenueForProfile,
  hasVenuePermission,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import { recordAuditEvent } from "@/lib/audit-log";
import { publishMenuAvailability } from "@/lib/aggregators";
import {
  menuCategorySchema,
  menuItemSchema,
  uuidSchema,
} from "@/lib/dine-validation";

export type MenuActionResult = { ok: true } | { ok: false; error: string };

function failure(error: unknown, fallback: string): MenuActionResult {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    return { ok: false, error: "That name is already in use." };
  }
  console.error("Menu action failed", error);
  return { ok: false, error: fallback };
}

async function getManagedVenue() {
  const profile = await getCurrentProfile();
  if (!profile || !hasVenuePermission(profile, "menu")) return null;

  return getVenueForProfile(profile);
}

function revalidateMenu() {
  revalidatePath("/venue/menu");
  revalidatePath("/venue");
  revalidatePath("/menu");
}

function syncAggregatorMenu(venueId: string) {
  publishMenuAvailability(venueId).catch((error) => {
    console.error("Aggregator menu sync failed", error);
  });
}

async function auditMenu(
  venueId: string,
  action: string,
  entityType: string,
  entityId: string | null,
  metadata?: Prisma.InputJsonValue,
) {
  const profile = await getCurrentProfile();
  if (!profile) return;
  await recordAuditEvent({
    actor: profile,
    venueId,
    action,
    entityType,
    entityId,
    metadata,
  });
}

export async function saveMenuCategory(
  input: unknown,
): Promise<MenuActionResult> {
  const parsed = menuCategorySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Enter a valid category name." };
  }

  const venue = await getManagedVenue();
  if (!venue) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  let entityId = parsed.data.id ?? null;
  try {
    if (parsed.data.id) {
      const category = await prisma.menuCategory.findFirst({
        where: { id: parsed.data.id, venueId: venue.id },
        select: { id: true },
      });
      if (!category) {
        return { ok: false, error: "That category could not be found." };
      }

      await prisma.menuCategory.update({
        where: { id: category.id },
        data: {
          name: parsed.data.name,
          sortOrder: parsed.data.sortOrder,
        },
      });
    } else {
      const category = await prisma.menuCategory.create({
        data: {
          venueId: venue.id,
          name: parsed.data.name,
          sortOrder: parsed.data.sortOrder,
        },
      });
      entityId = category.id;
    }
  } catch (error) {
    return failure(error, "That category could not be saved.");
  }

  await auditMenu(
    venue.id,
    parsed.data.id ? "menu.category.updated" : "menu.category.created",
    "menu_category",
    entityId,
    { name: parsed.data.name },
  );

  revalidateMenu();
  return { ok: true };
}

export async function deleteMenuCategory(
  categoryId: string,
): Promise<MenuActionResult> {
  const parsed = uuidSchema.safeParse(categoryId);
  if (!parsed.success) {
    return { ok: false, error: "Invalid category." };
  }

  const venue = await getManagedVenue();
  if (!venue) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  try {
    const category = await prisma.menuCategory.findFirst({
      where: { id: parsed.data, venueId: venue.id },
      select: { id: true },
    });
    if (!category) {
      return { ok: false, error: "That category could not be found." };
    }

    await prisma.menuCategory.delete({ where: { id: category.id } });
  } catch (error) {
    return failure(error, "That category could not be removed.");
  }

  await auditMenu(
    venue.id,
    "menu.category.deleted",
    "menu_category",
    parsed.data,
  );

  revalidateMenu();
  syncAggregatorMenu(venue.id);
  return { ok: true };
}

export async function saveMenuItem(input: unknown): Promise<MenuActionResult> {
  const parsed = menuItemSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Check the item name, price, and category." };
  }

  const venue = await getManagedVenue();
  if (!venue) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  if (parsed.data.categoryId) {
    const category = await prisma.menuCategory.findFirst({
      where: { id: parsed.data.categoryId, venueId: venue.id },
      select: { id: true },
    });
    if (!category) {
      return { ok: false, error: "That category could not be found." };
    }
  }

  let entityId = parsed.data.id ?? null;
  try {
    if (parsed.data.id) {
      const item = await prisma.menuItem.findFirst({
        where: { id: parsed.data.id, venueId: venue.id },
        select: { id: true },
      });
      if (!item) {
        return { ok: false, error: "That menu item could not be found." };
      }

      await prisma.menuItem.update({
        where: { id: item.id },
        data: {
          name: parsed.data.name,
          description: parsed.data.description || null,
          price: parsed.data.price,
          categoryId: parsed.data.categoryId || null,
          imageUrl: parsed.data.imageUrl || null,
          dietary: parsed.data.dietary,
          tags: parsed.data.tags,
          available: parsed.data.available,
          sortOrder: parsed.data.sortOrder,
        },
      });
    } else {
      const item = await prisma.menuItem.create({
        data: {
          venueId: venue.id,
          name: parsed.data.name,
          description: parsed.data.description || null,
          price: parsed.data.price,
          categoryId: parsed.data.categoryId || null,
          imageUrl: parsed.data.imageUrl || null,
          dietary: parsed.data.dietary,
          tags: parsed.data.tags,
          available: parsed.data.available,
          sortOrder: parsed.data.sortOrder,
        },
      });
      entityId = item.id;
    }
  } catch (error) {
    return failure(error, "That menu item could not be saved.");
  }

  await auditMenu(
    venue.id,
    parsed.data.id ? "menu.item.updated" : "menu.item.created",
    "menu_item",
    entityId,
    { name: parsed.data.name, price: parsed.data.price },
  );

  revalidateMenu();
  syncAggregatorMenu(venue.id);
  return { ok: true };
}

export async function deleteMenuItem(
  itemId: string,
): Promise<MenuActionResult> {
  const parsed = uuidSchema.safeParse(itemId);
  if (!parsed.success) {
    return { ok: false, error: "Invalid menu item." };
  }

  const venue = await getManagedVenue();
  if (!venue) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  try {
    const item = await prisma.menuItem.findFirst({
      where: { id: parsed.data, venueId: venue.id },
      select: { id: true },
    });
    if (!item) {
      return { ok: false, error: "That menu item could not be found." };
    }

    await prisma.menuItem.delete({ where: { id: item.id } });
  } catch (error) {
    return failure(error, "That menu item could not be removed.");
  }

  await auditMenu(
    venue.id,
    "menu.item.deleted",
    "menu_item",
    parsed.data,
  );

  revalidateMenu();
  syncAggregatorMenu(venue.id);
  return { ok: true };
}

export async function setMenuItemAvailability(
  itemId: string,
  available: boolean,
): Promise<MenuActionResult> {
  const parsed = uuidSchema.safeParse(itemId);
  if (!parsed.success) {
    return { ok: false, error: "Invalid menu item." };
  }

  const venue = await getManagedVenue();
  if (!venue) {
    return { ok: false, error: "You don't have access to this venue." };
  }

  try {
    const item = await prisma.menuItem.findFirst({
      where: { id: parsed.data, venueId: venue.id },
      select: { id: true },
    });
    if (!item) {
      return { ok: false, error: "That menu item could not be found." };
    }

    await prisma.menuItem.update({
      where: { id: item.id },
      data: { available },
    });
  } catch (error) {
    return failure(error, "That availability could not be updated.");
  }

  await auditMenu(
    venue.id,
    "menu.item.availability.updated",
    "menu_item",
    parsed.data,
    { available },
  );

  revalidateMenu();
  syncAggregatorMenu(venue.id);
  return { ok: true };
}
