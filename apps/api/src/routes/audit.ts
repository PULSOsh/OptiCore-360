import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';

const auditQuerySchema = z.object({
  unitId: z.string().uuid().optional(),
  entity: z.string().optional(),
  entityId: z.string().optional(),
});

export async function auditRoutes(app: FastifyInstance): Promise<void> {
  app.get('/audit-logs', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = user.memberships
      .filter((membership) => hasPermission(user, membership.unitId, 'audit.view'))
      .map((membership) => membership.unitId);
    if (unitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const parsed = auditQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }
    const { unitId, entity, entityId } = parsed.data;
    if (unitId && !hasPermission(user, unitId, 'audit.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const logs = await prisma.auditLog.findMany({
      where: {
        tenantId: user.tenantId,
        unitId: unitId ?? { in: unitIds },
        ...(entity ? { entity } : {}),
        ...(entityId ? { entityId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return reply.send({ logs });
  });
}
