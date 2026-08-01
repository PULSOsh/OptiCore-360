import { prisma, Prisma } from '@opticore/database';

interface AuditInput {
  tenantId: string;
  userId?: string | null;
  unitId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}

export async function writeAudit(input: AuditInput): Promise<void> {
  await prisma.auditLog.create({
    data: {
      tenantId: input.tenantId,
      userId: input.userId ?? null,
      unitId: input.unitId ?? null,
      action: input.action,
      entity: input.entity,
      entityId: input.entityId ?? null,
      ...(input.metadata ? { metadata: input.metadata as Prisma.InputJsonValue } : {}),
    },
  });
}
