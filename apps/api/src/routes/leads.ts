import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, LeadStage, LeadSource } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { createNotification } from '../lib/notifications';

const createLeadSchema = z.object({
  unitId: z.string().uuid(),
  customerId: z.string().uuid().optional(),
  campaignId: z.string().uuid().optional(),
  name: z.string().min(1),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  source: z.nativeEnum(LeadSource).default(LeadSource.OUTRO),
  estimatedValue: z.number().min(0).optional(),
  notes: z.string().optional(),
});

const updateLeadSchema = z.object({
  stage: z.nativeEnum(LeadStage).optional(),
  name: z.string().min(1).optional(),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  estimatedValue: z.number().min(0).optional(),
  notes: z.string().optional(),
  lostReason: z.string().optional(),
});

const leadFromCustomerSchema = z.object({
  customerId: z.string().uuid(),
  campaignId: z.string().uuid().optional(),
  source: z.nativeEnum(LeadSource).default(LeadSource.OUTRO),
  estimatedValue: z.number().min(0).optional(),
  notes: z.string().optional(),
});

export async function leadRoutes(app: FastifyInstance): Promise<void> {
  app.get('/leads', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const allowedUnitIds = user.memberships
      .filter((m) => hasPermission(user, m.unit.id, 'lead.view'))
      .map((m) => m.unit.id);

    if (allowedUnitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const leads = await prisma.lead.findMany({
      where: { tenantId: user.tenantId, unitId: { in: allowedUnitIds } },
      include: { customer: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({ leads });
  });

  app.get('/customers/:customerId/leads', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { customerId } = request.params as { customerId: string };

    const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'lead.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const leads = await prisma.lead.findMany({
      where: { customerId, tenantId: user.tenantId },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({ leads });
  });

  app.post('/leads', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = createLeadSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const { unitId } = parsed.data;
    if (!hasPermission(user, unitId, 'lead.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const lead = await prisma.lead.create({
      data: { ...parsed.data, tenantId: user.tenantId },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId,
      action: 'lead.created',
      entity: 'Lead',
      entityId: lead.id,
    });

    await createNotification({
      tenantId: user.tenantId,
      unitId,
      type: 'LEAD_CRIADO',
      title: 'Novo lead no funil',
      message: `${lead.name} entrou no funil comercial.`,
      link: '/dashboard/crm',
    });

    return reply.code(201).send({ lead });
  });

  app.patch('/leads/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateLeadSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const lead = await prisma.lead.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!lead) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, lead.unitId, 'lead.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const updated = await prisma.lead.update({ where: { id }, data: parsed.data });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: lead.unitId,
      action: 'lead.updated',
      entity: 'Lead',
      entityId: id,
      metadata: { from: lead.stage, to: updated.stage },
    });

    return reply.send({ lead: updated });
  });

  app.post('/leads/:id/convert', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const lead = await prisma.lead.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!lead) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, lead.unitId, 'lead.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      let customerId = lead.customerId;
      if (!customerId) {
        const customer = await tx.customer.create({
          data: {
            tenantId: user.tenantId,
            unitId: lead.unitId,
            name: lead.name,
            phone: lead.phone,
            email: lead.email,
          },
        });
        customerId = customer.id;
      }

      return tx.lead.update({ where: { id }, data: { stage: LeadStage.GANHO, customerId } });
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: lead.unitId,
      action: 'lead.converted',
      entity: 'Lead',
      entityId: id,
      metadata: { customerId: updated.customerId, customerCreated: !lead.customerId },
    });

    return reply.send({ lead: updated });
  });

  app.post('/leads/from-customer', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = leadFromCustomerSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }
    const { customerId, campaignId, source, estimatedValue, notes } = parsed.data;

    const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'lead.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const existing = await prisma.lead.findFirst({
      where: {
        tenantId: user.tenantId,
        customerId,
        stage: { notIn: [LeadStage.GANHO, LeadStage.PERDIDO] },
      },
    });
    if (existing) {
      return reply.code(409).send({ error: 'lead_ja_existe', leadId: existing.id });
    }

    const lead = await prisma.lead.create({
      data: {
        tenantId: user.tenantId,
        unitId: customer.unitId,
        customerId,
        campaignId,
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        source,
        stage: LeadStage.QUALIFICADO,
        estimatedValue,
        notes,
      },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: customer.unitId,
      action: 'lead.created_from_customer',
      entity: 'Lead',
      entityId: lead.id,
      metadata: { customerId },
    });

    await createNotification({
      tenantId: user.tenantId,
      unitId: customer.unitId,
      type: 'LEAD_CRIADO',
      title: 'Novo lead no funil',
      message: `${lead.name} entrou no funil comercial.`,
      link: '/dashboard/crm',
    });

    return reply.code(201).send({ lead });
  });
}
