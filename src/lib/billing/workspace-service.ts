import "server-only";

import { randomBytes } from "node:crypto";
import { cache } from "react";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { planLinkLimit } from "@/lib/billing/plans";
import { parseDemoConfig } from "@/lib/demo/schema";
import { isSafeHttpUrl } from "@/lib/urls";
import type { DemoConfig } from "@/types/demo";
import type {
  BillingCycle,
  BillingSnapshot,
  LinkRow,
  PlanTier,
  SubscriptionRow,
  SubscriptionStatus,
  WorkspaceRow,
} from "@/types/billing";

const LINK_SLUG_RE = /^[a-z0-9][a-z0-9-]{2,47}$/;

const RESERVED_LINK_SLUGS = new Set([
  "admin",
  "api",
  "c",
  "dashboard",
  "demo",
  "login",
  "menu",
  "paused",
  "receipt",
  "s",
  "staff",
  "t",
  "venue",
  "unavailable",
]);

function trimSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 38);
}

function suffix(length = 4): string {
  return randomBytes(8)
    .toString("base64url")
    .replace(/[^a-z0-9]/gi, "")
    .toLowerCase()
    .slice(0, length);
}

export function normalizeLinkSlug(value: string): string | null {
  const slug = trimSlug(value);
  if (!LINK_SLUG_RE.test(slug) || RESERVED_LINK_SLUGS.has(slug)) return null;
  return slug;
}

function workspaceNameFromEmail(email?: string | null): string {
  const prefix = email?.split("@")[0]?.replace(/[._-]+/g, " ").trim();
  if (!prefix) return "My workspace";
  return prefix
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")
    .slice(0, 60);
}

function workspaceSlugBase(email?: string | null): string {
  const prefix = email?.split("@")[0] ?? "workspace";
  const base = trimSlug(prefix) || "workspace";
  return base.slice(0, 30);
}

function toWorkspaceRow(workspace: {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  createdAt: Date;
}): WorkspaceRow {
  return {
    id: workspace.id,
    owner_id: workspace.ownerId,
    name: workspace.name,
    slug: workspace.slug,
    created_at: workspace.createdAt.toISOString(),
  };
}

function toSubscriptionRow(subscription: {
  id: string;
  workspaceId: string;
  planTier: PlanTier;
  billingCycle: BillingCycle;
  razorpaySubscriptionId: string | null;
  razorpayCustomerId: string | null;
  status: SubscriptionStatus;
  linkLimit: number;
  currentPeriodEnd: Date | null;
}): SubscriptionRow {
  return {
    id: subscription.id,
    workspace_id: subscription.workspaceId,
    plan_tier: subscription.planTier,
    billing_cycle: subscription.billingCycle,
    razorpay_subscription_id: subscription.razorpaySubscriptionId,
    razorpay_customer_id: subscription.razorpayCustomerId,
    status: subscription.status,
    link_limit: subscription.linkLimit,
    current_period_end: subscription.currentPeriodEnd?.toISOString() ?? null,
  };
}

function toLinkRow(link: {
  id: string;
  workspaceId: string;
  slug: string;
  label: string | null;
  defaultUrl: string;
  rules: Prisma.JsonValue | null;
  isActive: boolean;
  tapCount: number;
  lastTapAt: Date | null;
  createdAt: Date;
}): LinkRow {
  return {
    id: link.id,
    workspace_id: link.workspaceId,
    slug: link.slug,
    label: link.label,
    default_url: link.defaultUrl,
    rules: link.rules,
    is_active: link.isActive,
    tap_count: link.tapCount,
    last_tap_at: link.lastTapAt?.toISOString() ?? null,
    created_at: link.createdAt.toISOString(),
  };
}

export async function getOrCreateWorkspace(
  userId: string,
  email?: string | null,
) {
  const existing = await prisma.workspace.findFirst({
    where: { ownerId: userId },
    orderBy: { createdAt: "asc" },
    include: { subscription: true },
  });

  if (existing) {
    if (existing.subscription) return existing;
    const subscription = await prisma.subscription.create({
      data: {
        workspaceId: existing.id,
        planTier: "starter",
        billingCycle: "monthly",
        status: "trialing",
        linkLimit: planLinkLimit("starter"),
      },
    });
    return { ...existing, subscription };
  }

  const base = workspaceSlugBase(email);
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const slug = `${base}-${suffix(attempt === 0 ? 4 : 5)}`.slice(0, 48);
    try {
      return await prisma.workspace.create({
        data: {
          ownerId: userId,
          name: workspaceNameFromEmail(email),
          slug,
          subscription: {
            create: {
              planTier: "starter",
              billingCycle: "monthly",
              status: "trialing",
              linkLimit: planLinkLimit("starter"),
            },
          },
        },
        include: { subscription: true },
      });
    } catch (error) {
      lastError = error;
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        continue;
      }
      throw error;
    }
  }

  console.error("Could not create workspace", lastError);
  throw lastError instanceof Error
    ? lastError
    : new Error("Could not create workspace");
}

export async function getWorkspaceBilling(
  userId: string,
  email?: string | null,
): Promise<BillingSnapshot> {
  const workspace = await getOrCreateWorkspace(userId, email);
  const links = await prisma.link.findMany({
    where: { workspaceId: workspace.id },
    orderBy: { createdAt: "desc" },
  });

  return {
    workspace: toWorkspaceRow(workspace),
    subscription: workspace.subscription
      ? toSubscriptionRow(workspace.subscription)
      : null,
    links: links.map(toLinkRow),
  };
}

export const getWorkspaceForUser = cache(async (userId: string) => {
  const workspaces = await prisma.workspace.findMany({
    where: { ownerId: userId },
    orderBy: { createdAt: "asc" },
    include: { subscription: true },
  });

  // Prefer a workspace that is actually subscribed; otherwise fall back to the
  // oldest workspace (the original behaviour).
  return (
    workspaces.find(
      (workspace) =>
        workspace.subscription?.status === "active" ||
        workspace.subscription?.status === "trialing",
    ) ??
    workspaces[0] ??
    null
  );
});

export function isSubscriptionServiceable(
  status: SubscriptionStatus | null | undefined,
): boolean {
  // Trialing workspaces should be usable before the first charge. Only a
  // paused/cancelled subscription takes the public link offline.
  return status === "active" || status === "trialing";
}

export async function getPublicLink(slug: string) {
  if (!LINK_SLUG_RE.test(slug)) return null;
  return prisma.link.findUnique({
    where: { slug },
    include: {
      workspace: {
        include: { subscription: true },
      },
    },
  });
}

async function uniqueDemoSlug(
  tx: Prisma.TransactionClient,
  preferred: string,
): Promise<string> {
  const normalized = normalizeLinkSlug(preferred) ?? "taplink-link";
  const candidates = [
    normalized,
    `${normalized}-${suffix(3)}`,
    `${normalized}-${suffix(4)}`,
    `${normalized}-${suffix(5)}`,
  ];

  for (let attempt = 0; attempt < 12; attempt += 1) {
    const slug =
      candidates[attempt] ??
      `${normalized.slice(0, 34)}-${suffix(6)}`;
    const existing = await tx.link.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!existing) return slug;
  }

  return `${normalized.slice(0, 28)}-${suffix(8)}`;
}

export async function createLinkFromDemoConfig(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  config: DemoConfig,
) {
  const defaultUrl = isSafeHttpUrl(config.targetUrl)
    ? config.targetUrl
    : config.fallbackUrl;
  const slug = await uniqueDemoSlug(tx, config.slug || config.businessName);

  return tx.link.create({
    data: {
      workspaceId,
      slug,
      label: config.businessName.slice(0, 120),
      defaultUrl,
      rules: config as unknown as Prisma.InputJsonValue,
      isActive: true,
    },
  });
}

/**
 * Idempotent first-link provisioning. The webhook may deliver authenticated and
 * charged for the same checkout, and Razorpay retries failed deliveries.
 */
export async function provisionFirstLinkIfNeeded(
  tx: Prisma.TransactionClient,
  subscription: {
    id: string;
    workspaceId: string;
    linkLimit: number;
    prefillDemoConfig: Prisma.JsonValue | null;
    provisionedAt: Date | null;
  },
) {
  if (subscription.provisionedAt || !subscription.prefillDemoConfig) {
    return null;
  }

  const config = parseDemoConfig(subscription.prefillDemoConfig);
  if (!config) {
    console.warn("Ignoring invalid prefillDemoConfig", subscription.id);
    return null;
  }

  const existingCount = await tx.link.count({
    where: { workspaceId: subscription.workspaceId },
  });
  if (existingCount >= subscription.linkLimit) {
    return null;
  }

  const link = await createLinkFromDemoConfig(
    tx,
    subscription.workspaceId,
    config,
  );

  await tx.subscription.update({
    where: { id: subscription.id },
    data: { provisionedAt: new Date() },
  });

  return link;
}

export async function findSubscriptionForWebhook(
  tx: Prisma.TransactionClient,
  razorpaySubscriptionId: string | null,
  workspaceId: string | null,
) {
  if (razorpaySubscriptionId) {
    const byRazorpay = await tx.subscription.findUnique({
      where: { razorpaySubscriptionId },
    });
    if (byRazorpay) return byRazorpay;
  }

  if (workspaceId) {
    return tx.subscription.findUnique({ where: { workspaceId } });
  }

  return null;
}

export async function upsertSubscriptionFromCheckout(input: {
  workspaceId: string;
  planTier: PlanTier;
  billingCycle: BillingCycle;
  razorpaySubscriptionId: string;
  prefillDemoConfig: DemoConfig | null;
}) {
  return prisma.subscription.upsert({
    where: { workspaceId: input.workspaceId },
    create: {
      workspaceId: input.workspaceId,
      planTier: input.planTier,
      billingCycle: input.billingCycle,
      razorpaySubscriptionId: input.razorpaySubscriptionId,
      status: "trialing",
      linkLimit: planLinkLimit(input.planTier),
      prefillDemoConfig: input.prefillDemoConfig
        ? (input.prefillDemoConfig as unknown as Prisma.InputJsonValue)
        : Prisma.JsonNull,
      provisionedAt: null,
    },
    update: {
      planTier: input.planTier,
      billingCycle: input.billingCycle,
      razorpaySubscriptionId: input.razorpaySubscriptionId,
      status: "trialing",
      linkLimit: planLinkLimit(input.planTier),
      prefillDemoConfig: input.prefillDemoConfig
        ? (input.prefillDemoConfig as unknown as Prisma.InputJsonValue)
        : Prisma.JsonNull,
      provisionedAt: null,
    },
  });
}
