import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, BudgetStatus } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { sendEmail, budgetSentEmailTemplate } from '../lib/email';

const itemSchema = z.object({
  description: z.string().min(1),
  frameId: z.string().uuid().optional(),
  lensId: z.string().uuid().optional(),
  quantity: z.number().int().min(1).default(1),
  unitPrice: z.number().min(0),
  discount: z.number().min(0).default(0),
});

const createBudgetSchema = z.object({
  prescriptionId: z.string().uuid().optional(),
  validUntil: z.string().datetime().optional(),
  notes: z.string().optional(),
  items: z.array(itemSchema).min(1),
});

const statusUpdateSchema = z.object({
  status: z.nativeEnum(BudgetStatus),
});

function toNumber(value: unknown): number {
  return Number(value as number | string);
}

function computeTotal(items: { quantity: number; unitPrice: unknown; discount: unknown }[]) {
  return items.reduce((sum, item) => {
    const subtotal = item.quantity * toNumber(item.unitPrice) - toNumber(item.discount);
    return sum + subtotal;
  }, 0);
}

export async function budgetRoutes(app: FastifyInstance): Promise<void> {
  app.get('/customers/:customerId/budgets', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { customerId } = request.params as { customerId: string };

    const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'budget.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const budgets = await prisma.budget.findMany({
      where: { customerId, tenantId: user.tenantId },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({
      budgets: budgets.map((b) => ({ ...b, total: computeTotal(b.items) })),
    });
  });

  app.post('/customers/:customerId/budgets', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { customerId } = request.params as { customerId: string };
    const parsed = createBudgetSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'budget.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { items, validUntil, prescriptionId, notes } = parsed.data;

    const previousCount = await prisma.budget.count({
      where: { tenantId: user.tenantId, customerId, prescriptionId: prescriptionId ?? undefined },
    });

    const budget = await prisma.budget.create({
      data: {
        tenantId: user.tenantId,
        unitId: customer.unitId,
        customerId,
        prescriptionId,
        validUntil: validUntil ? new Date(validUntil) : undefined,
        notes,
        version: previousCount + 1,
        items: {
          create: items.map((item) => ({
            description: item.description,
            frameId: item.frameId,
            lensId: item.lensId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discount: item.discount,
          })),
        },
      },
      include: { items: true },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: customer.unitId,
      action: 'budget.created',
      entity: 'Budget',
      entityId: budget.id,
    });

    return reply.code(201).send({ budget: { ...budget, total: computeTotal(budget.items) } });
  });

  app.get('/budgets/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const budget = await prisma.budget.findFirst({
      where: { id, tenantId: user.tenantId },
      include: { items: { include: { frame: true, lens: true } }, customer: true },
    });
    if (!budget) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, budget.unitId, 'budget.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    return reply.send({ budget: { ...budget, total: computeTotal(budget.items) } });
  });

  app.patch('/budgets/:id/status', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = statusUpdateSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }

    const budget = await prisma.budget.findFirst({
      where: { id, tenantId: user.tenantId },
      include: { items: true, customer: true },
    });
    if (!budget) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }

    const { status } = parsed.data;
    const needsApproval = status === BudgetStatus.APROVADO || status === BudgetStatus.RECUSADO;
    const permission = needsApproval ? 'budget.approve' : 'budget.manage';
    if (!hasPermission(user, budget.unitId, permission)) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const updated = await prisma.budget.update({ where: { id }, data: { status } });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: budget.unitId,
      action: 'budget.status_changed',
      entity: 'Budget',
      entityId: id,
      metadata: { from: budget.status, to: status },
    });

    if (status === BudgetStatus.ENVIADO && budget.status !== BudgetStatus.ENVIADO && budget.customer.email) {
      const tenant = await prisma.tenant.findUnique({ where: { id: user.tenantId }, select: { name: true } });
      await sendEmail({
        to: budget.customer.email,
        subject: 'Você recebeu um novo orçamento',
        html: budgetSentEmailTemplate(budget.customer.name, tenant?.name ?? '', computeTotal(budget.items)),
      });
    }

    return reply.send({ budget: updated });
  });
}
