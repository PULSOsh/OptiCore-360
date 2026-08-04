import type { FastifyInstance } from 'fastify';
import { prisma } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';

export async function auditRoutes(app: FastifyInstance): Promise<void> {
  app.get('/audit-logs', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const canViewAudit = user.memberships.some((m) => hasPermission(user, m.unitId, 'audit.view'));
    if (!canViewAudit) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { entity, entityId } = request.query as { entity?: string; entityId?: string };

    const logs = await prisma.auditLog.findMany({
      where: {
        tenantId: user.tenantId,
        ...(entity ? { entity } : {}),
        ...(entityId ? { entityId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return reply.send({ logs });
  });
}
