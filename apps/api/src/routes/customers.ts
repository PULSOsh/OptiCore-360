import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, ConsentStatus, type Prisma } from '@opticore/database';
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

const customerListQuerySchema = z.object({
  search: z.string().trim().min(1).max(200).optional(),
  status: z.enum(['active', 'archived', 'all']).default('active'),
  sort: z.enum(['recent', 'oldest', 'name_asc', 'name_desc']).default('recent'),
  unitId: z.string().uuid().optional(),
  createdFrom: z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'data_invalida').optional(),
  createdTo: z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'data_invalida').optional(),
});

const customerArchiveSchema = z.object({
  archived: z.boolean(),
});

const CUSTOMER_LIST_LIMIT = 100;

export async function customerRoutes(app: FastifyInstance): Promise<void> {
  app.get('/customers', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const allowedUnitIds = user.memberships
      .filter((membership) => hasPermission(user, membership.unitId, 'customer.view'))
      .map((membership) => membership.unitId);
    if (allowedUnitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const parsed = customerListQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }
    const { search, status, sort, unitId, createdFrom, createdTo } = parsed.data;
    if (unitId && !allowedUnitIds.includes(unitId)) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    const createdToDate = createdTo ? new Date(createdTo) : undefined;
    if (createdToDate && createdTo && /^\d{4}-\d{2}-\d{2}$/.test(createdTo)) {
      createdToDate.setUTCHours(23, 59, 59, 999);
    }

    const where: Prisma.CustomerWhereInput = {
      tenantId: user.tenantId,
      unitId: unitId ?? { in: allowedUnitIds },
      ...(status === 'active' ? { isActive: true } : status === 'archived' ? { isActive: false } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { cpf: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(createdFrom || createdTo
        ? {
            createdAt: {
              ...(createdFrom ? { gte: new Date(createdFrom) } : {}),
              ...(createdToDate ? { lte: createdToDate } : {}),
            },
          }
        : {}),
    };
    const orderBy: Prisma.CustomerOrderByWithRelationInput[] =
      sort === 'oldest'
        ? [{ createdAt: 'asc' }, { id: 'asc' }]
        : sort === 'name_asc'
          ? [{ name: 'asc' }, { id: 'asc' }]
          : sort === 'name_desc'
            ? [{ name: 'desc' }, { id: 'asc' }]
            : [{ createdAt: 'desc' }, { id: 'desc' }];

    const [customers, total] = await prisma.$transaction([
      prisma.customer.findMany({ where, orderBy, take: CUSTOMER_LIST_LIMIT }),
      prisma.customer.count({ where }),
    ]);

    return reply.send({ customers, total });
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

  app.patch('/customers/:id/archive', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = customerArchiveSchema.safeParse(request.body);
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

    const isActive = !parsed.data.archived;
    const customer = await prisma.customer.update({
      where: { id },
      data: { isActive },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: existing.unitId,
      action: parsed.data.archived ? 'customer.archived' : 'customer.restored',
      entity: 'Customer',
      entityId: id,
      metadata: { previousIsActive: existing.isActive, isActive },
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
