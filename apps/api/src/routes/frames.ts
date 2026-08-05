import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, FrameMaterial, FrameStatus } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';

const createFrameSchema = z.object({
  unitId: z.string().uuid(),
  code: z.string().min(1),
  brand: z.string().min(1),
  model: z.string().optional(),
  material: z.nativeEnum(FrameMaterial).optional(),
  color: z.string().optional(),
  price: z.number().min(0).optional(),
  aro: z.number().min(0).max(80).optional(),
  ponte: z.number().min(0).max(40).optional(),
  diagonalMaior: z.number().min(0).max(90).optional(),
  status: z.nativeEnum(FrameStatus).optional(),
  location: z.string().optional(),
  notes: z.string().optional(),
});

const updateStatusSchema = z.object({
  status: z.nativeEnum(FrameStatus),
});

const updateFrameSchema = createFrameSchema
  .omit({ unitId: true, code: true, status: true })
  .partial();

export async function frameRoutes(app: FastifyInstance): Promise<void> {
  app.get('/frames', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    if (!user.memberships.some((m) => hasPermission(user, m.unitId, 'frame.view'))) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    const unitIds = user.memberships.filter((m) => hasPermission(user, m.unitId, 'frame.view')).map((m) => m.unitId);
    const query = request.query as { search?: string };

    const frames = await prisma.frame.findMany({
      where: {
        tenantId: user.tenantId,
        unitId: { in: unitIds },
        ...(query.search
          ? {
              OR: [
                { brand: { contains: query.search, mode: 'insensitive' as const } },
                { code: { contains: query.search, mode: 'insensitive' as const } },
                { model: { contains: query.search, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return reply.send({ frames });
  });

  app.post('/frames', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = createFrameSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }
    const { unitId, ...rest } = parsed.data;

    if (!hasPermission(user, unitId, 'frame.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const existing = await prisma.frame.findFirst({ where: { tenantId: user.tenantId, code: rest.code } });
    if (existing) {
      return reply.code(409).send({ error: 'codigo_ja_cadastrado' });
    }

    const frame = await prisma.frame.create({ data: { tenantId: user.tenantId, unitId, ...rest } });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId,
      action: 'frame.created',
      entity: 'Frame',
      entityId: frame.id,
    });

    return reply.code(201).send({ frame });
  });

  app.get('/frames/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const frame = await prisma.frame.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!frame) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, frame.unitId, 'frame.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    return reply.send({ frame });
  });

  app.patch('/frames/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateFrameSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const frame = await prisma.frame.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!frame) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, frame.unitId, 'frame.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const updated = await prisma.frame.update({ where: { id }, data: parsed.data });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: frame.unitId,
      action: 'frame.updated',
      entity: 'Frame',
      entityId: id,
    });

    return reply.send({ frame: updated });
  });

  app.patch('/frames/:id/status', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }

    const frame = await prisma.frame.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!frame) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, frame.unitId, 'frame.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { status } = parsed.data;
    const updated = await prisma.frame.update({ where: { id }, data: { status } });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: frame.unitId,
      action: 'frame.status_changed',
      entity: 'Frame',
      entityId: id,
      metadata: { from: frame.status, to: status },
    });

    return reply.send({ frame: updated });
  });
}
