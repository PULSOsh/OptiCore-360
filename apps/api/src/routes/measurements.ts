import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';

export const measurementSchema = z.object({
  frameId: z.string().uuid().optional(),
  dnpOd: z.number().min(0).max(50).optional(),
  dnpOe: z.number().min(0).max(50).optional(),
  dnpBinocular: z.number().min(0).max(90).optional(),
  alturaOd: z.number().min(0).max(60).optional(),
  alturaOe: z.number().min(0).max(60).optional(),
  aro: z.number().min(0).max(80).optional(),
  ponte: z.number().min(0).max(40).optional(),
  diagonalMaior: z.number().min(0).max(90).optional(),
  distanciaVertice: z.number().min(0).max(30).optional(),
  anguloPantoscopico: z.number().min(-20).max(30).optional(),
  notes: z.string().optional(),
});

const updateMeasurementSchema = measurementSchema.partial();

export async function measurementRoutes(app: FastifyInstance): Promise<void> {
  app.get('/customers/:customerId/measurements', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { customerId } = request.params as { customerId: string };

    const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'measurement.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const measurements = await prisma.measurement.findMany({
      where: { customerId, tenantId: user.tenantId },
      include: { frame: true },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({ measurements });
  });

  app.post('/customers/:customerId/measurements', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { customerId } = request.params as { customerId: string };
    const parsed = measurementSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'measurement.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const measurement = await prisma.measurement.create({
      data: { tenantId: user.tenantId, customerId, ...parsed.data },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: customer.unitId,
      action: 'measurement.created',
      entity: 'Measurement',
      entityId: measurement.id,
    });

    return reply.code(201).send({ measurement });
  });

  app.patch('/measurements/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateMeasurementSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const current = await prisma.measurement.findFirst({
      where: { id, tenantId: user.tenantId },
      include: { customer: true },
    });
    if (!current) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, current.customer.unitId, 'measurement.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    if (parsed.data.frameId) {
      const frame = await prisma.frame.findFirst({ where: { id: parsed.data.frameId, tenantId: user.tenantId } });
      if (!frame || !hasPermission(user, frame.unitId, 'frame.view')) {
        return reply.code(400).send({ error: 'armacao_invalida' });
      }
    }

    const measurement = await prisma.measurement.update({
      where: { id: current.id },
      data: parsed.data,
      include: { frame: true },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: current.customer.unitId,
      action: 'measurement.updated',
      entity: 'Measurement',
      entityId: measurement.id,
    });

    return reply.send({ measurement });
  });

  app.delete('/measurements/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const current = await prisma.measurement.findFirst({
      where: { id, tenantId: user.tenantId },
      include: { customer: true },
    });
    if (!current) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, current.customer.unitId, 'measurement.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    await prisma.measurement.delete({ where: { id: current.id } });
    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: current.customer.unitId,
      action: 'measurement.deleted',
      entity: 'Measurement',
      entityId: current.id,
    });

    return reply.send({ deleted: true });
  });
}
