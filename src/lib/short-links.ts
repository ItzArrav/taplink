import "server-only";

import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { normalizeHttpUrl } from "@/lib/urls";

export const SHORT_LINK_SLUG_RE = /^[a-z0-9][a-z0-9-]{2,47}$/;

const RESERVED = new Set([
  "admin",
  "api",
  "c",
  "dashboard",
  "login",
  "menu",
  "receipt",
  "s",
  "staff",
  "t",
  "venue",
]);

export type ShortLinkRecord = {
  id: string;
  slug: string;
  targetUrl: string | null;
  label: string | null;
  active: boolean;
  tapCount: number;
  venueId: string | null;
  tableId: string | null;
  tableCode: string | null;
  createdAt: string;
};

function baseSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

function randomSuffix(length = 5): string {
  return randomBytes(8)
    .toString("base64url")
    .replace(/[^a-z0-9]/gi, "")
    .toLowerCase()
    .slice(0, length);
}

export function normalizeShortSlug(input: string): string | null {
  const value = input.trim().toLowerCase();
  if (!SHORT_LINK_SLUG_RE.test(value)) return null;
  if (RESERVED.has(value)) return null;
  return value;
}

export function buildShortSlug(preferred?: string | null): string {
  const base = baseSlug(preferred ?? "link") || "link";
  return `${base}-${randomSuffix(4)}`.slice(0, 48);
}

export type CreateShortLinkInput = {
  venueId: string;
  branchId: string | null;
  tableId?: string | null;
  label?: string | null;
  customSlug?: string | null;
  targetUrl?: string | null;
};

export async function createShortLink(input: CreateShortLinkInput) {
  const label = input.label?.trim().slice(0, 120) || null;

  let targetUrl: string | null = null;
  if (input.tableId) {
    const table = await prisma.venueTable.findFirst({
      where: { id: input.tableId, venueId: input.venueId },
      select: { id: true, code: true },
    });
    if (!table) return { ok: false as const, error: "table_not_found" };
  } else {
    targetUrl = normalizeHttpUrl(input.targetUrl ?? "");
    if (!targetUrl) return { ok: false as const, error: "invalid_url" };
  }

  const requestedSlug = input.customSlug?.trim()
    ? normalizeShortSlug(input.customSlug)
    : null;
  if (input.customSlug?.trim() && !requestedSlug) {
    return { ok: false as const, error: "invalid_slug" };
  }

  const candidates = requestedSlug
    ? [requestedSlug, `${requestedSlug}-${randomSuffix(4)}`, buildShortSlug(requestedSlug)]
    : [buildShortSlug(label)];

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const slug =
      candidates[attempt] ??
      `${baseSlug(requestedSlug ?? label ?? "link") || "link"}-${randomSuffix(5)}`;

    try {
      const link = await prisma.shortLink.create({
        data: {
          slug,
          targetUrl,
          venueId: input.venueId,
          branchId: input.branchId,
          tableId: input.tableId || null,
          label,
          active: true,
        },
      });
      return { ok: true as const, link };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        continue;
      }
      console.error("Create short link failed", error);
      return { ok: false as const, error: "create_failed" };
    }
  }

  return { ok: false as const, error: "slug_collision" };
}

export async function listShortLinks(venueId: string): Promise<ShortLinkRecord[]> {
  const links = await prisma.shortLink.findMany({
    where: { venueId },
    orderBy: { createdAt: "desc" },
    include: { table: { select: { code: true } } },
  });

  return links.map((link) => ({
    id: link.id,
    slug: link.slug,
    targetUrl: link.targetUrl,
    label: link.label,
    active: link.active,
    tapCount: link.tapCount,
    venueId: link.venueId,
    tableId: link.tableId,
    tableCode: link.table?.code ?? null,
    createdAt: link.createdAt.toISOString(),
  }));
}

export type ResolvedShortLink =
  | { kind: "external"; url: string; id: string }
  | { kind: "table"; code: string; id: string }
  | { kind: "none" };

export async function resolveShortLink(slug: string): Promise<ResolvedShortLink> {
  if (!SHORT_LINK_SLUG_RE.test(slug)) return { kind: "none" };

  const link = await prisma.shortLink.findUnique({
    where: { slug },
    include: { table: { select: { code: true, venueId: true } } },
  });

  if (!link || !link.active) return { kind: "none" };

  if (link.tableId) {
    if (!link.table) return { kind: "none" };
    // Guard against a table being moved to another venue after linking.
    if (link.venueId && link.table.venueId !== link.venueId) {
      return { kind: "none" };
    }
    return { kind: "table", code: link.table.code, id: link.id };
  }

  const url = normalizeHttpUrl(link.targetUrl ?? "");
  if (!url) return { kind: "none" };
  return { kind: "external", url, id: link.id };
}

export async function recordShortLinkTap(id: string) {
  try {
    await prisma.shortLink.update({
      where: { id },
      data: { tapCount: { increment: 1 } },
    });
  } catch (error) {
    console.error("Short link tap logging failed", error);
  }
}
