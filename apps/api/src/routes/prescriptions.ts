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

const updatePrescriptionSchema = createPrescriptionSchema.partial();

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

    const current = await prisma.prescription.findFirst({
      where: { id, tenantId: user.tenantId },
      include: { customer: true },
    });
    if (!current) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, current.customer.unitId, 'prescription.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { issuedAt, expiresAt, professionalName, notes, od, oe } = parsed.data;
    const prescription = await prisma.prescription.update({
      where: { id: current.id },
      data: {
        ...(professionalName !== undefined ? { professionalName } : {}),
        ...(issuedAt !== undefined ? { issuedAt: new Date(issuedAt) } : {}),
        ...(expiresAt !== undefined ? { expiresAt: new Date(expiresAt) } : {}),
        ...(notes !== undefined ? { notes } : {}),
        ...(od ? flattenEye('od', od) : {}),
        ...(oe ? flattenEye('oe', oe) : {}),
      },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: current.customer.unitId,
      action: 'prescription.updated',
      entity: 'Prescription',
      entityId: prescription.id,
    });

    return reply.send({ prescription, versioned: false });
  });

  app.delete('/prescriptions/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const current = await prisma.prescription.findFirst({
      where: { id, tenantId: user.tenantId },
      include: { customer: true },
    });
    if (!current) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, current.customer.unitId, 'prescription.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    await prisma.prescription.delete({ where: { id: current.id } });
    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: current.customer.unitId,
      action: 'prescription.deleted',
      entity: 'Prescription',
      entityId: current.id,
    });

    return reply.send({ deleted: true });
  });
}
