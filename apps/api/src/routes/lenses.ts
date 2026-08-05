import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, LensDesign } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';

const createLensSchema = z.object({
  manufacturer: z.string().min(1),
  line: z.string().min(1),
  design: z.nativeEnum(LensDesign).optional(),
  material: z.string().optional(),
  price: z.number().min(0).optional(),
  refractiveIndex: z.number().min(1).max(2).optional(),
  treatments: z.array(z.string()).optional(),
  rangeSphericalMin: z.number().min(-30).max(30).optional(),
  rangeSphericalMax: z.number().min(-30).max(30).optional(),
  rangeCylinderMin: z.number().min(-10).max(10).optional(),
  rangeCylinderMax: z.number().min(-10).max(10).optional(),
  notes: z.string().optional(),
});

const updateLensSchema = createLensSchema.partial().extend({
  isActive: z.boolean().optional(),
});

function anyUnitHasPermission(user: NonNullable<Parameters<typeof hasPermission>[0]>, code: string): boolean {
  return user.memberships.some((m) => hasPermission(user, m.unitId, code));
}

export async function lensRoutes(app: FastifyInstance): Promise<void> {
  app.get('/lenses', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    if (!anyUnitHasPermission(user, 'lens.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    const query = request.query as { search?: string };

    const lenses = await prisma.lens.findMany({
      where: {
        tenantId: user.tenantId,
        isActive: true,
        ...(query.search
          ? {
              OR: [
                { manufacturer: { contains: query.search, mode: 'insensitive' as const } },
                { line: { contains: query.search, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return reply.send({ lenses });
  });

  app.post('/lenses', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    if (!anyUnitHasPermission(user, 'lens.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    const parsed = createLensSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const lens = await prisma.lens.create({ data: { tenantId: user.tenantId, ...parsed.data } });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      action: 'lens.created',
      entity: 'Lens',
      entityId: lens.id,
    });

    return reply.code(201).send({ lens });
  });

  app.get('/lenses/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    if (!anyUnitHasPermission(user, 'lens.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    const { id } = request.params as { id: string };
    const lens = await prisma.lens.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!lens) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    return reply.send({ lens });
  });

  app.patch('/lenses/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    if (!anyUnitHasPermission(user, 'lens.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    const { id } = request.params as { id: string };
    const parsed = updateLensSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const lens = await prisma.lens.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!lens) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }

    const updated = await prisma.lens.update({ where: { id }, data: parsed.data });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      action: 'lens.updated',
      entity: 'Lens',
      entityId: id,
    });

    return reply.send({ lens: updated });
  });
}
