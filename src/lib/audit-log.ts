import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getRequestContext } from "@/lib/request-context";

export type AuditActor = {
  id?: string | null;
  email?: string | null;
  role?: string | null;
};

export type AuditEventInput = {
  actor?: AuditActor | null;
  venueId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
};

export async function recordAuditEvent(input: AuditEventInput) {
  try {
    const context = await getRequestContext();
    await prisma.auditLog.create({
      data: {
        actorId: input.actor?.id ?? null,
        actorEmail: input.actor?.email ?? null,
        actorRole: input.actor?.role ?? null,
        venueId: input.venueId ?? null,
        action: input.action.slice(0, 120),
        entityType: input.entityType.slice(0, 80),
        entityId: input.entityId?.slice(0, 120) ?? null,
        metadata: input.metadata,
        ipAddress: context.ip,
        userAgent: context.userAgent,
      },
    });
  } catch (error) {
    console.error("Audit log write failed", error);
  }
}

export async function getAuditLogs(venueId: string, take = 80) {
  return prisma.auditLog.findMany({
    where: { venueId },
    orderBy: { createdAt: "desc" },
    take,
  });
}
