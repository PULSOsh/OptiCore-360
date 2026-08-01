import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, ConsentStatus } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';

const consentEnum = z.nativeEnum(ConsentStatus);

const createCustomerSchema = z.object({
  unitId: z.string().uuid(),
  name: z.string().min(2),
  cpf: z.string().optional(),
  birthDate: z.string().datetime().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
  personalDataConsent: consentEnum.optional(),
  clinicalDataConsent: consentEnum.optional(),
  marketingConsent: consentEnum.optional(),
});

const updateCustomerSchema = createCustomerSchema.partial().omit({ unitId: true });

const createDependentSchema = z.object({
  name: z.string().min(2),
  birthDate: z.string().datetime().optional(),
  relationship: z.string().optional(),
});

export async function customerRoutes(app: FastifyInstance): Promise<void> {
  app.get('/customers', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    if (!user.memberships.some((m) => hasPermission(user, m.unitId, 'customer.view'))) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    const unitIds = user.memberships
      .filter((m) => hasPermission(user, m.unitId, 'customer.view'))
      .map((m) => m.unitId);

    const query = request.query as { search?: string };
    const customers = await prisma.customer.findMany({
      where: {
        tenantId: user.tenantId,
        unitId: { in: unitIds },
        ...(query.search
          ? { name: { contains: query.search, mode: 'insensitive' as const } }
          : {}),
      },
      orderBy: { name: 'asc' },
      take: 100,
    });

    return reply.send({ customers });
  });

  app.post('/customers', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = createCustomerSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }
    const { unitId, birthDate, ...rest } = parsed.data;

    if (!hasPermission(user, unitId, 'customer.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const customer = await prisma.customer.create({
      data: {
        tenantId: user.tenantId,
        unitId,
        birthDate: birthDate ? new Date(birthDate) : undefined,
        ...rest,
      },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId,
      action: 'customer.created',
      entity: 'Customer',
      entityId: customer.id,
    });

    return reply.code(201).send({ customer });
  });

  app.get('/customers/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const customer = await prisma.customer.findFirst({
      where: { id, tenantId: user.tenantId },
      include: {
        dependents: true,
        prescriptions: { orderBy: { issuedAt: 'desc' } },
      },
    });

    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'customer.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    return reply.send({ customer });
  });

  app.patch('/customers/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateCustomerSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const existing = await prisma.customer.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!existing) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, existing.unitId, 'customer.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { birthDate, ...rest } = parsed.data;
    const customer = await prisma.customer.update({
      where: { id },
      data: { ...rest, ...(birthDate ? { birthDate: new Date(birthDate) } : {}) },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: existing.unitId,
      action: 'customer.updated',
      entity: 'Customer',
      entityId: id,
    });

    return reply.send({ customer });
  });

  app.post('/customers/:id/dependents', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = createDependentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }

    const customer = await prisma.customer.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'customer.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { birthDate, ...rest } = parsed.data;
    const dependent = await prisma.dependent.create({
      data: {
        tenantId: user.tenantId,
        customerId: id,
        birthDate: birthDate ? new Date(birthDate) : undefined,
        ...rest,
      },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: customer.unitId,
      action: 'dependent.created',
      entity: 'Dependent',
      entityId: dependent.id,
    });

    return reply.code(201).send({ dependent });
  });
}
