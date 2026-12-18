import type { Prisma, UserRole } from "@prisma/client";
import { prisma } from "@/lib/db";

export type AuditAction =
  | "BRIEF_CREATED"
  | "PLAN_APPROVED"
  | "DRAFTS_GENERATED"
  | "ASSET_EDITED"
  | "ASSET_REGENERATED"
  | "ASSET_APPROVED"
  | "APPROVAL_BLOCKED"
  | "CAMPAIGN_LAUNCHED"
  | "ACCESS_DENIED";

export interface AuditLogInput {
  campaignId?: string | null;
  actorEmail: string;
  actorRole: UserRole;
  action: AuditAction;
  entityType: string;
  entityId: string;
  metadata?: Prisma.InputJsonValue;
}

export async function recordAuditLog(input: AuditLogInput) {
  return prisma.auditLog.create({
    data: {
      campaignId: input.campaignId ?? null,
      actorEmail: input.actorEmail,
      actorRole: input.actorRole,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      metadata: input.metadata ?? {},
    },
  });
}
