import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, SaleType, ServiceOrderStatus, ServiceOrderWorkflow } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';

const MONTAGEM_STAGES: ServiceOrderStatus[] = [
  ServiceOrderStatus.AGUARDANDO_LABORATORIO,
  ServiceOrderStatus.EM_MONTAGEM,
  ServiceOrderStatus.CONFERENCIA,
  ServiceOrderStatus.PRONTO_ENTREGA,
  ServiceOrderStatus.ENTREGUE,
  ServiceOrderStatus.CANCELADA,
];

const CONSERTO_STAGES: ServiceOrderStatus[] = [
  ServiceOrderStatus.CONSERTANDO,
  ServiceOrderStatus.FINALIZANDO,
  ServiceOrderStatus.ENTREGUE,
  ServiceOrderStatus.CANCELADA,
];

const GLASSES_PARTS = [
  'ARO_DIREITO',
  'ARO_ESQUERDO',
  'PONTE',
  'PLAQUETA_DIREITA',
  'PLAQUETA_ESQUERDA',
  'DOBRADICA_DIREITA',
  'DOBRADICA_ESQUERDA',
  'HASTE_DIREITA',
  'HASTE_ESQUERDA',
] as const;

const createServiceOrderSchema = z.object({
  expectedDate: z.string().datetime().optional(),
  notes: z.string().optional(),
  brokenPart: z.enum(GLASSES_PARTS).optional(),
});

const updateServiceOrderSchema = z.object({
  notes: z.string().optional(),
  resolutionNotes: z.string().optional(),
  brokenPart: z.enum(GLASSES_PARTS).nullable().optional(),
});

const updateStatusSchema = z.object({
  status: z.nativeEnum(ServiceOrderStatus),
});

export async function serviceOrderRoutes(app: FastifyInstance): Promise<void> {
  app.get('/service-orders', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = user.memberships
      .filter((m) => hasPermission(user, m.unitId, 'serviceorder.view'))
      .map((m) => m.unitId);
    if (unitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { workflow } = request.query as { workflow?: string };
    const workflowFilter =
      workflow === ServiceOrderWorkflow.CONSERTO
        ? ServiceOrderWorkflow.CONSERTO
        : workflow === ServiceOrderWorkflow.MONTAGEM
          ? ServiceOrderWorkflow.MONTAGEM
          : undefined;

    const serviceOrders = await prisma.serviceOrder.findMany({
      where: {
        tenantId: user.tenantId,
        unitId: { in: unitIds },
        status: { not: ServiceOrderStatus.CANCELADA },
        ...(workflowFilter ? { workflow: workflowFilter } : {}),
      },
      include: {
        sale: { include: { items: true } },
        items: true,
        customer: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({ serviceOrders });
  });

  app.get('/customers/:customerId/service-orders', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { customerId } = request.params as { customerId: string };

    const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'serviceorder.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const serviceOrders = await prisma.serviceOrder.findMany({
      where: { customerId, tenantId: user.tenantId },
      include: { sale: { include: { items: true } }, items: true },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({ serviceOrders });
  });

  app.get('/service-orders/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const serviceOrder = await prisma.serviceOrder.findFirst({
      where: { id, tenantId: user.tenantId },
      include: {
        sale: { include: { items: true, payments: true } },
        items: true,
        customer: { select: { id: true, name: true, phone: true, email: true } },
      },
    });
    if (!serviceOrder) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, serviceOrder.unitId, 'serviceorder.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    return reply.send({ serviceOrder });
  });

  app.post('/sales/:id/service-orders', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = createServiceOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const sale = await prisma.sale.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!sale) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, sale.unitId, 'serviceorder.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const existing = await prisma.serviceOrder.findUnique({ where: { saleId: sale.id } });
    if (existing) {
      return reply.code(409).send({ error: 'ordem_ja_existe' });
    }

    const { expectedDate, notes, brokenPart } = parsed.data;
    const isConserto = sale.type === SaleType.CONSERTO;

    const serviceOrder = await prisma.serviceOrder.create({
      data: {
        tenantId: user.tenantId,
        unitId: sale.unitId,
        customerId: sale.customerId,
        saleId: sale.id,
        workflow: isConserto ? ServiceOrderWorkflow.CONSERTO : ServiceOrderWorkflow.MONTAGEM,
        status: isConserto ? ServiceOrderStatus.CONSERTANDO : ServiceOrderStatus.AGUARDANDO_LABORATORIO,
        expectedDate: expectedDate ? new Date(expectedDate) : undefined,
        notes,
        brokenPart: isConserto ? brokenPart : undefined,
      },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: sale.unitId,
      action: 'serviceorder.created',
      entity: 'ServiceOrder',
      entityId: serviceOrder.id,
      metadata: { saleId: sale.id },
    });

    return reply.code(201).send({ serviceOrder });
  });

  app.patch('/service-orders/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateServiceOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const serviceOrder = await prisma.serviceOrder.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!serviceOrder) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, serviceOrder.unitId, 'serviceorder.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const updated = await prisma.serviceOrder.update({ where: { id }, data: parsed.data });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: serviceOrder.unitId,
      action: 'serviceorder.updated',
      entity: 'ServiceOrder',
      entityId: id,
    });

    return reply.send({ serviceOrder: updated });
  });

  app.patch('/service-orders/:id/status', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }

    const serviceOrder = await prisma.serviceOrder.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!serviceOrder) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, serviceOrder.unitId, 'serviceorder.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { status } = parsed.data;
    const validStages =
      serviceOrder.workflow === ServiceOrderWorkflow.CONSERTO ? CONSERTO_STAGES : MONTAGEM_STAGES;
    if (!validStages.includes(status)) {
      return reply.code(400).send({ error: 'estagio_invalido_para_fluxo' });
    }

    const updated = await prisma.serviceOrder.update({
      where: { id },
      data: {
        status,
        deliveredAt: status === ServiceOrderStatus.ENTREGUE ? new Date() : serviceOrder.deliveredAt,
      },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: serviceOrder.unitId,
      action: 'serviceorder.status_changed',
      entity: 'ServiceOrder',
      entityId: id,
      metadata: { from: serviceOrder.status, to: status },
    });

    return reply.send({ serviceOrder: updated });
  });
}
