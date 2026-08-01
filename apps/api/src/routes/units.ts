import type { FastifyInstance } from 'fastify';
import { prisma } from '@opticore/database';
import { requireAuth } from '../lib/auth-guard';

export async function unitRoutes(app: FastifyInstance): Promise<void> {
  app.get('/units', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = user.memberships.map((m) => m.unitId);

    const units = await prisma.unit.findMany({
      where: { tenantId: user.tenantId, id: { in: unitIds } },
      orderBy: { createdAt: 'asc' },
    });

    return reply.send({ units });
  });
}
