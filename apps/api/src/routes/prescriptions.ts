import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';

const eyeSchema = z.object({
  spherical: z.number().min(-30).max(30).optional(),
  cylinder: z.number().min(-10).max(10).optional(),
  axis: z.number().int().min(0).max(180).optional(),
  addition: z.number().min(0).max(6).optional(),
  prism: z.number().min(0).max(10).optional(),
  prismBase: z.string().optional(),
});

const createPrescriptionSchema = z.object({
  professionalName: z.string().optional(),
  issuedAt: z.string().datetime(),
  expiresAt: z.string().datetime().optional(),
  notes: z.string().optional(),
  od: eyeSchema.optional(),
  oe: eyeSchema.optional(),
});

const updatePrescriptionSchema = createPrescriptionSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: 'ao_menos_um_campo' },
);

const prescriptionArchiveSchema = z.object({
  archived: z.boolean(),
});

function flattenEye(prefix: 'od' | 'oe', eye?: z.infer<typeof eyeSchema>) {
  if (!eye) return {};
  return {
    [`${prefix}Spherical`]: eye.spherical,
    [`${prefix}Cylinder`]: eye.cylinder,
    [`${prefix}Axis`]: eye.axis,
    [`${prefix}Addition`]: eye.addition,
    [`${prefix}Prism`]: eye.prism,
    [`${prefix}PrismBase`]: eye.prismBase,
  };
}

export async function prescriptionRoutes(app: FastifyInstance): Promise<void> {
  app.get('/customers/:customerId/prescriptions', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { customerId } = request.params as { customerId: string };

    const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'prescription.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const prescriptions = await prisma.prescription.findMany({
      where: { customerId, tenantId: user.tenantId },
      orderBy: { issuedAt: 'desc' },
    });

    return reply.send({ prescriptions });
  });

  app.post('/customers/:customerId/prescriptions', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { customerId } = request.params as { customerId: string };
    const parsed = createPrescriptionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'prescription.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { issuedAt, expiresAt, professionalName, notes, od, oe } = parsed.data;

    const prescription = await prisma.prescription.create({
      data: {
        tenantId: user.tenantId,
        customerId,
        professionalName,
        notes,
        issuedAt: new Date(issuedAt),
        expiresAt: expiresAt ? new Date(expiresAt) : undefined,
        ...flattenEye('od', od),
        ...flattenEye('oe', oe),
      },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: customer.unitId,
      action: 'prescription.created',
      entity: 'Prescription',
      entityId: prescription.id,
    });

    return reply.code(201).send({ prescription });
  });

  app.patch('/prescriptions/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updatePrescriptionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const existing = await prisma.prescription.findFirst({
      where: { id, tenantId: user.tenantId },
      include: {
        customer: { select: { unitId: true } },
        _count: { select: { budgets: true } },
      },
    });
    if (!existing) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, existing.customer.unitId, 'prescription.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const data = parsed.data;
    const patch = {
      ...(data.professionalName !== undefined ? { professionalName: data.professionalName } : {}),
      ...(data.issuedAt !== undefined ? { issuedAt: new Date(data.issuedAt) } : {}),
      ...(data.expiresAt !== undefined ? { expiresAt: new Date(data.expiresAt) } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
      ...flattenEye('od', data.od),
      ...flattenEye('oe', data.oe),
    };

    const versioned = existing._count.budgets > 0;
    const prescription = versioned
      ? await prisma.$transaction(async (tx) => {
          const created = await tx.prescription.create({
            data: {
              tenantId: existing.tenantId,
              customerId: existing.customerId,
              supersedesId: existing.id,
              professionalName: data.professionalName ?? existing.professionalName,
              issuedAt: data.issuedAt ? new Date(data.issuedAt) : existing.issuedAt,
              expiresAt: data.expiresAt ? new Date(data.expiresAt) : existing.expiresAt,
              notes: data.notes ?? existing.notes,
              odSpherical: data.od?.spherical ?? existing.odSpherical,
              odCylinder: data.od?.cylinder ?? existing.odCylinder,
              odAxis: data.od?.axis ?? existing.odAxis,
              odAddition: data.od?.addition ?? existing.odAddition,
              odPrism: data.od?.prism ?? existing.odPrism,
              odPrismBase: data.od?.prismBase ?? existing.odPrismBase,
              oeSpherical: data.oe?.spherical ?? existing.oeSpherical,
              oeCylinder: data.oe?.cylinder ?? existing.oeCylinder,
              oeAxis: data.oe?.axis ?? existing.oeAxis,
              oeAddition: data.oe?.addition ?? existing.oeAddition,
              oePrism: data.oe?.prism ?? existing.oePrism,
              oePrismBase: data.oe?.prismBase ?? existing.oePrismBase,
            },
          });
          await tx.prescription.update({
            where: { id: existing.id },
            data: { archivedAt: new Date() },
          });
          return created;
        })
      : await prisma.prescription.update({ where: { id }, data: patch });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: existing.customer.unitId,
      action: versioned ? 'prescription.versioned' : 'prescription.updated',
      entity: 'Prescription',
      entityId: prescription.id,
      metadata: versioned ? { supersedesId: existing.id } : { prescriptionId: existing.id },
    });

    return reply.send({ prescription, versioned });
  });

  app.patch('/prescriptions/:id/archive', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = prescriptionArchiveSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const existing = await prisma.prescription.findFirst({
      where: { id, tenantId: user.tenantId },
      include: { customer: { select: { unitId: true } } },
    });
    if (!existing) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, existing.customer.unitId, 'prescription.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const archivedAt = parsed.data.archived ? new Date() : null;
    const prescription = await prisma.prescription.update({
      where: { id },
      data: { archivedAt },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: existing.customer.unitId,
      action: parsed.data.archived ? 'prescription.archived' : 'prescription.restored',
      entity: 'Prescription',
      entityId: id,
      metadata: { previousArchivedAt: existing.archivedAt?.toISOString() ?? null },
    });

    return reply.send({ prescription });
  });

  app.delete('/prescriptions/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const existing = await prisma.prescription.findFirst({
      where: { id, tenantId: user.tenantId },
      include: {
        customer: { select: { unitId: true } },
        _count: { select: { budgets: true } },
      },
    });
    if (!existing) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, existing.customer.unitId, 'prescription.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    if (existing._count.budgets > 0) {
      return reply.code(409).send({ error: 'receita_em_uso' });
    }

    try {
      await prisma.prescription.delete({ where: { id } });
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2003') {
        return reply.code(409).send({ error: 'receita_em_uso' });
      }
      throw error;
    }

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: existing.customer.unitId,
      action: 'prescription.deleted',
      entity: 'Prescription',
      entityId: id,
    });

    return reply.code(204).send();
  });
}
