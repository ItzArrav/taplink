"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { hashPassword } from "@/lib/auth";
import { getCurrentProfile } from "@/lib/auth";
import { getBaseUrl } from "@/lib/app-url";
import { prisma } from "@/lib/db";
import { normalizeDietary, normalizeMenuTags } from "@/lib/menu-details";
import {
  normalizeAccentColor,
  normalizeCardStyle,
  normalizeMenuTheme,
  type AccentColorKey,
  type CardStyleKey,
  type MenuThemeKey,
} from "@/lib/menu-themes";

const itemSchema = z.object({
  name: z.string().trim().min(1).max(100),
  category: z.string().trim().min(1).max(60),
  price: z.coerce.number().min(0).max(100000),
  imageUrl: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((value) =>
      value && /^\/dish-photo\/[a-z0-9-]{2,80}$/.test(value) ? value : undefined,
    ),
  dietary: z
    .unknown()
    .optional()
    .transform((value) => normalizeDietary(value)),
  tags: z
    .unknown()
    .optional()
    .transform((value) => normalizeMenuTags(value)),
});

const restaurantSchema = z.object({
  name: z.string().trim().min(2).max(80),
  storeCategory: z.string().trim().min(2).max(40),
  phone: z.string().trim().min(6).max(30),
  tableCount: z.coerce.number().int().min(1).max(60),
  address: z.string().trim().min(3).max(200),
  ownerEmail: z.string().trim().email().max(254),
  ownerPassword: z.string().max(100),
  menuTheme: z
    .unknown()
    .optional()
    .transform((value) => normalizeMenuTheme(value)),
  accentColor: z
    .unknown()
    .optional()
    .transform((value) => normalizeAccentColor(value)),
  cardStyle: z
    .unknown()
    .optional()
    .transform((value) => normalizeCardStyle(value)),
  items: z.array(itemSchema).max(300),
});

export type CreatedTableQr = {
  name: string;
  code: string;
  menuUrl: string;
  qrSvgUrl: string;
  qrPngUrl: string;
  downloadName: string;
};

export type CreateRestaurantState =
  | { status: "idle" }
  | {
      status: "success";
      venueId: string;
      venueName: string;
      ownerEmail: string;
      initialPassword: string | null;
      tableCount: number;
      itemCount: number;
      firstTableCode: string | null;
      tables: CreatedTableQr[];
      menuTheme: MenuThemeKey;
      accentColor: AccentColorKey;
      cardStyle: CardStyleKey;
    }
  | { status: "error"; message: string };

function slugify(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "restaurant"
  );
}

function randomSuffix() {
  return randomBytes(3).toString("hex");
}

function randomPassword() {
  const words = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const bytes = randomBytes(8);
  let out = "";
  for (let index = 0; index < 6; index += 1) {
    out += words[bytes[index] % words.length];
  }
  out += digits[bytes[6] % digits.length];
  out += digits[bytes[7] % digits.length];
  return `${out.slice(0, 4)}-${out.slice(4)}`;
}

function randomTableCode() {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(8);
  let out = "";
  for (let index = 0; index < 8; index += 1) {
    out += alphabet[bytes[index] % alphabet.length];
  }
  return out;
}

async function uniqueVenueSlug(name: string) {
  const base = slugify(name);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const slug = attempt === 0 ? base : `${base}-${randomSuffix()}`;
    const existing = await prisma.venue.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!existing) return slug;
  }
  return `${base}-${randomSuffix()}`;
}

async function uniqueSlug(
  model: "organization" | "workspace" | "branch",
  base: string,
) {
  const clean = slugify(base);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const slug = attempt === 0 ? clean : `${clean}-${randomSuffix()}`;
    const existing =
      model === "organization"
        ? await prisma.organization.findUnique({ where: { slug }, select: { id: true } })
        : model === "workspace"
          ? await prisma.workspace.findUnique({ where: { slug }, select: { id: true } })
          : await prisma.branch.findUnique({ where: { slug }, select: { id: true } });
    if (!existing) return slug;
  }
  return `${clean}-${randomSuffix()}`;
}

export async function createRestaurantAction(
  _previous: CreateRestaurantState,
  formData: FormData,
): Promise<CreateRestaurantState> {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "superadmin") {
    return { status: "error", message: "Superadmin access is required." };
  }

  let parsedItems: unknown;
  try {
    parsedItems = JSON.parse(String(formData.get("itemsJson") ?? "[]"));
  } catch {
    return { status: "error", message: "The menu items could not be read." };
  }

  const parsed = restaurantSchema.safeParse({
    name: formData.get("name"),
    storeCategory: formData.get("storeCategory"),
    phone: formData.get("phone"),
    tableCount: formData.get("tableCount"),
    address: formData.get("address"),
    ownerEmail: String(formData.get("ownerEmail") ?? "").trim().toLowerCase(),
    ownerPassword: String(formData.get("ownerPassword") ?? ""),
    menuTheme: formData.get("menuTheme"),
    accentColor: formData.get("accentColor"),
    cardStyle: formData.get("cardStyle"),
    items: parsedItems,
  });

  if (!parsed.success) {
    return { status: "error", message: "Check the highlighted details and try again." };
  }
  const data = parsed.data;
  const ownerPassword = data.ownerPassword.trim();
  if (ownerPassword && ownerPassword.length < 8) {
    return {
      status: "error",
      message: "Owner password must be at least 8 characters, or leave it blank to generate one.",
    };
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: data.ownerEmail },
    select: { id: true, role: true, passwordHash: true, deletedAt: true },
  });
  if (existingUser?.deletedAt) {
    return { status: "error", message: "That owner email belongs to a deleted account." };
  }
  if (existingUser && existingUser.role !== "owner") {
    return {
      status: "error",
      message: "That email already belongs to a non-owner account.",
    };
  }

  // Normalise menu items: unique categories keep first-seen order, dedupe item
  // names so the (venue, name) unique constraint can't trip mid-transaction.
  const seenItems = new Set<string>();
  const items = data.items.filter((item) => {
    const key = item.name.toLowerCase();
    if (seenItems.has(key)) return false;
    seenItems.add(key);
    return true;
  });

  if (items.length === 0) {
    return { status: "error", message: "Add at least one menu item." };
  }

  const categoryOrder: string[] = [];
  for (const item of items) {
    const normalized = item.category.trim() || "Menu";
    if (!categoryOrder.includes(normalized)) categoryOrder.push(normalized);
  }

  const tableCodes: string[] = [];
  for (let index = 0; index < data.tableCount; index += 1) {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const code = randomTableCode();
      const clash =
        tableCodes.includes(code) ||
        (await prisma.venueTable.findUnique({ where: { code }, select: { id: true } }));
      if (!clash) {
        tableCodes.push(code);
        break;
      }
    }
  }
  if (tableCodes.length !== data.tableCount) {
    return {
      status: "error",
      message: "We couldn't allocate table codes. Please try again.",
    };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      let ownerId: string;
      let passwordToSet: string | null = null;

      if (existingUser) {
        ownerId = existingUser.id;
        if (!existingUser.passwordHash) {
          passwordToSet = ownerPassword || randomPassword();
          await tx.user.update({
            where: { id: existingUser.id },
            data: { passwordHash: await hashPassword(passwordToSet) },
          });
        }
      } else {
        passwordToSet = ownerPassword || randomPassword();
        const createdUser = await tx.user.create({
          data: {
            email: data.ownerEmail,
            role: "owner",
            passwordHash: await hashPassword(passwordToSet),
          },
          select: { id: true },
        });
        ownerId = createdUser.id;
      }

      const baseSlug = slugify(data.name);
      const orgSlug = `${baseSlug}-${randomSuffix()}`;
      const organization = await tx.organization.create({
        data: {
          ownerId,
          name: data.name,
          slug: orgSlug,
        },
        select: { id: true },
      });

      const branchSlug = `${baseSlug}-${randomSuffix()}`;
      const branch = await tx.branch.create({
        data: {
          organizationId: organization.id,
          name: data.address.slice(0, 80),
          slug: branchSlug,
          address: data.address,
        },
        select: { id: true },
      });

      const venueSlug = await uniqueVenueSlug(data.name);
      const venue = await tx.venue.create({
        data: {
          ownerId,
          organizationId: organization.id,
          branchId: branch.id,
          name: data.name,
          slug: venueSlug,
          phone: data.phone,
          storeCategory: data.storeCategory,
          menuTheme: data.menuTheme,
          accentColor: data.accentColor,
          cardStyle: data.cardStyle,
          currency: "INR",
        },
        select: { id: true },
      });

      // Workspace + active Restaurant plan so the owner can use the venue panel.
      let workspace = await tx.workspace.findFirst({
        where: { ownerId },
        orderBy: { createdAt: "asc" },
        select: { id: true, subscription: { select: { planTier: true, status: true } } },
      });
      if (!workspace) {
        const wsSlug = await uniqueSlug("workspace", `${baseSlug}-workspace`);
        const created = await tx.workspace.create({
          data: {
            ownerId,
            name: data.name,
            slug: wsSlug,
          },
          select: { id: true },
        });
        workspace = { id: created.id, subscription: null };
      }
      const existingSub = workspace.subscription;
      if (
        !existingSub ||
        !(
          existingSub.status === "active" &&
          (existingSub.planTier === "restaurant" || existingSub.planTier === "business")
        )
      ) {
        await tx.subscription.upsert({
          where: { workspaceId: workspace.id },
          create: {
            workspaceId: workspace.id,
            planTier: "restaurant",
            billingCycle: "monthly",
            status: "active",
            linkLimit: 3,
            currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
          },
          update: {
            planTier: "restaurant",
            status: "active",
            linkLimit: 3,
            currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
          },
        });
      }

      const categoryIds = new Map<string, string>();
      for (let index = 0; index < categoryOrder.length; index += 1) {
        const category = await tx.menuCategory.create({
          data: {
            venueId: venue.id,
            name: categoryOrder[index],
            sortOrder: index,
          },
          select: { id: true },
        });
        categoryIds.set(categoryOrder[index], category.id);
      }

      let sortOrder = 0;
      for (const item of items) {
        const categoryName = item.category.trim() || "Menu";
        await tx.menuItem.create({
          data: {
            venueId: venue.id,
            categoryId: categoryIds.get(categoryName) ?? null,
            name: item.name,
            price: item.price,
            imageUrl: item.imageUrl ?? null,
            dietary: item.dietary,
            tags: item.tags,
            sortOrder,
            available: true,
          },
        });
        sortOrder += 1;
      }

      const createdTables: Array<{ name: string; code: string }> = [];
      for (let index = 0; index < tableCodes.length; index += 1) {
        const tableName = `Table ${index + 1}`;
        await tx.venueTable.create({
          data: {
            venueId: venue.id,
            name: tableName,
            code: tableCodes[index],
          },
        });
        createdTables.push({ name: tableName, code: tableCodes[index] });
      }

      return {
        venueId: venue.id,
        passwordToSet,
        firstTableCode: tableCodes[0] ?? null,
        tables: createdTables,
      };
    });

    const baseUrl = (await getBaseUrl()).replace(/\/+$/, "");
    const tables: CreatedTableQr[] = result.tables.map((table) => {
      const menuUrl = `${baseUrl}/t/${table.code}`;
      return {
        name: table.name,
        code: table.code,
        menuUrl,
        qrSvgUrl: `/api/qr?value=${encodeURIComponent(menuUrl)}&format=svg&size=512`,
        qrPngUrl: `/api/qr?value=${encodeURIComponent(menuUrl)}&format=png&download=1&size=1024`,
        downloadName: `taplink-${data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "restaurant"}-${table.name.toLowerCase().replace(/\s+/g, "-")}.png`,
      };
    });

    revalidatePath("/admin");
    revalidatePath("/admin/restaurants");

    return {
      status: "success",
      venueId: result.venueId,
      venueName: data.name,
      ownerEmail: data.ownerEmail,
      initialPassword: result.passwordToSet,
      tableCount: data.tableCount,
      itemCount: items.length,
      firstTableCode: result.firstTableCode,
      tables,
      menuTheme: data.menuTheme,
      accentColor: data.accentColor,
      cardStyle: data.cardStyle,
    };
  } catch (error) {
    console.error("Restaurant creation failed", error);
    return {
      status: "error",
      message: "We couldn't create that restaurant. Please try again.",
    };
  }
}
