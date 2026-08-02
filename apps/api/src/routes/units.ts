import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, UnitType } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';

const createUnitSchema = z.object({
  name: z.string().min(1),
  type: z.nativeEnum(UnitType),
});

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

  app.post('/units', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const membershipWithManage = user.memberships.find((m) => hasPermission(user, m.unitId, 'unit.manage'));
    if (!membershipWithManage) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const parsed = createUnitSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const { name, type } = parsed.data;

    const unit = await prisma.$transaction(async (tx) => {
      const created = await tx.unit.create({ data: { tenantId: user.tenantId, name, type } });

      await tx.membership.create({
        data: { userId: user.id, unitId: created.id, roleId: membershipWithManage.roleId },
      });

      return created;
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: unit.id,
      action: 'unit.created',
      entity: 'Unit',
      entityId: unit.id,
    });

    return reply.code(201).send({ unit });
  });
}
