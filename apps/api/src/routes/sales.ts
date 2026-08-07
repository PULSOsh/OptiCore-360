import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, BudgetStatus, SaleStatus, SaleType, PaymentMethod, StockMovementType, type Prisma } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { applyLensStockMovement, LOW_STOCK_THRESHOLD } from '../lib/stock';
import { computeItemsTotal, computeSaleTotals, sumRealPayments } from '../lib/sale-totals';
import { awardLoyaltyPointsForSale, reverseLoyaltyPointsForSale } from '../lib/loyalty';
import { createNotification } from '../lib/notifications';
import { createDirectSale, CouponError, CreditError } from '../lib/sale-creation';
import { assertCreditAvailable } from '../lib/credit';

async function notifyLowStockLenses(
  tenantId: string,
  unitId: string,
  lowStockLensIds: string[],
): Promise<void> {
  for (const lensId of lowStockLensIds) {
    const lens = await prisma.lens.findUnique({ where: { id: lensId } });
    if (!lens) continue;
    await createNotification({
      tenantId,
      unitId,
      type: 'ESTOQUE_BAIXO',
      title: 'Estoque baixo',
      message: `${lens.manufacturer} ${lens.line} está com estoque baixo após uma venda.`,
      link: '/dashboard/lentes',
    });
  }
}

const paymentSchema = z.object({
  method: z.nativeEnum(PaymentMethod),
  amount: z.number().min(0.01),
  installments: z.number().int().min(1).default(1),
  notes: z.string().optional(),
});

const convertBudgetSchema = z.object({
  payments: z.array(paymentSchema).default([]),
});

const directSaleItemSchema = z.object({
  description: z.string().min(1),
  frameId: z.string().uuid().optional(),
  lensId: z.string().uuid().optional(),
  quantity: z.number().int().min(1).default(1),
  unitPrice: z.number().min(0),
  discount: z.number().min(0).default(0),
});

const createDirectSaleSchema = z.object({
  type: z.nativeEnum(SaleType).default(SaleType.VENDA),
  items: z.array(directSaleItemSchema).min(1),
  payments: z.array(paymentSchema).default([]),
  couponCode: z.string().optional(),
  dueDate: z.string().datetime().optional(),
});

export async function saleRoutes(app: FastifyInstance): Promise<void> {
  app.get('/customers/:customerId/sales', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { customerId } = request.params as { customerId: string };

    const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'sale.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const sales = await prisma.sale.findMany({
      where: { customerId, tenantId: user.tenantId },
      include: { items: true, payments: true },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({
      sales: sales.map((s) => ({ ...s, ...computeSaleTotals(s) })),
    });
  });

  app.post('/customers/:customerId/sales', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { customerId } = request.params as { customerId: string };
    const parsed = createDirectSaleSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'sale.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { type, items, payments, couponCode, dueDate } = parsed.data;

    let sale: Prisma.SaleGetPayload<{ include: { items: true; payments: true } }>;
    let lowStockLensIds: string[];
    try {
      ({ sale, lowStockLensIds } = await createDirectSale({
        tenantId: user.tenantId,
        unitId: customer.unitId,
        customerId,
        soldByUserId: user.id,
        type,
        items,
        payments,
        couponCode,
        dueDate: dueDate ? new Date(dueDate) : undefined,
      }));
    } catch (err) {
      if (err instanceof CouponError || err instanceof CreditError) {
        return reply.code(400).send({ error: err.code });
      }
      throw err;
    }

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: customer.unitId,
      action: 'sale.created_direct',
      entity: 'Sale',
      entityId: sale.id,
    });

    await notifyLowStockLenses(user.tenantId, customer.unitId, lowStockLensIds);

    return reply.code(201).send({ sale: { ...sale, ...computeSaleTotals(sale) } });
  });

  app.get('/sales', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = user.memberships.filter((m) => hasPermission(user, m.unitId, 'sale.view')).map((m) => m.unitId);
    if (unitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const query = request.query as {
      type?: string;
      unitId?: string;
      search?: string;
      from?: string;
      to?: string;
      sellerId?: string;
    };
    const type = query.type === SaleType.CONSERTO ? SaleType.CONSERTO : query.type === SaleType.VENDA ? SaleType.VENDA : undefined;
    const unitId = query.unitId && unitIds.includes(query.unitId) ? query.unitId : undefined;
    const from = query.from ? new Date(query.from) : undefined;
    const to = query.to ? new Date(query.to) : undefined;
    if (to) to.setHours(23, 59, 59, 999);

    const sales = await prisma.sale.findMany({
      where: {
        tenantId: user.tenantId,
        unitId: unitId ? unitId : { in: unitIds },
        ...(type ? { type } : {}),
        ...(query.sellerId ? { soldByUserId: query.sellerId } : {}),
        ...(from || to
          ? {
              createdAt: {
                ...(from ? { gte: from } : {}),
                ...(to ? { lte: to } : {}),
              },
            }
          : {}),
        ...(query.search
          ? { customer: { name: { contains: query.search, mode: 'insensitive' as const } } }
          : {}),
      },
      include: {
        items: true,
        payments: true,
        customer: { select: { id: true, name: true } },
        soldBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 300,
    });

    return reply.send({ sales: sales.map((s) => ({ ...s, ...computeSaleTotals(s) })) });
  });

  app.get('/sales/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const sale = await prisma.sale.findFirst({
      where: { id, tenantId: user.tenantId },
      include: { items: { include: { frame: true, lens: true } }, payments: true, customer: true },
    });
    if (!sale) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, sale.unitId, 'sale.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    return reply.send({ sale: { ...sale, ...computeSaleTotals(sale) } });
  });

  app.post('/budgets/:id/convert', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = convertBudgetSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const budget = await prisma.budget.findFirst({
      where: { id, tenantId: user.tenantId },
      include: { items: true },
    });
    if (!budget) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, budget.unitId, 'sale.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    if (budget.status !== BudgetStatus.APROVADO) {
      return reply.code(409).send({ error: 'orcamento_nao_aprovado' });
    }

    const existingSale = await prisma.sale.findUnique({ where: { budgetId: budget.id } });
    if (existingSale) {
      return reply.code(409).send({ error: 'orcamento_ja_convertido' });
    }

    const { payments } = parsed.data;
    const budgetTotal = computeItemsTotal(budget.items);
    const realPaidTotal = sumRealPayments(payments);
    const crediarioAmount = payments
      .filter((p) => p.method === PaymentMethod.CREDIARIO)
      .reduce((sum, p) => sum + p.amount, 0);
    const status =
      realPaidTotal <= 0 ? SaleStatus.ABERTA : realPaidTotal >= budgetTotal ? SaleStatus.PAGA : SaleStatus.PARCIAL;

    if (crediarioAmount > 0) {
      try {
        await assertCreditAvailable(prisma, user.tenantId, budget.customerId, crediarioAmount);
      } catch (err) {
        if (err instanceof CreditError) {
          return reply.code(400).send({ error: err.code });
        }
        throw err;
      }
    }

    const { created: sale, lowStockLensIds } = await prisma.$transaction(async (tx) => {
      const created = await tx.sale.create({
        data: {
          tenantId: user.tenantId,
          unitId: budget.unitId,
          customerId: budget.customerId,
          budgetId: budget.id,
          soldByUserId: user.id,
          status,
          items: {
            create: budget.items.map((item) => ({
              description: item.description,
              frameId: item.frameId,
              lensId: item.lensId,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              discount: item.discount,
            })),
          },
          payments: {
            create: payments.map((p) => ({
              method: p.method,
              amount: p.amount,
              installments: p.installments,
              notes: p.notes,
            })),
          },
        },
        include: { items: true, payments: true },
      });

      await tx.budget.update({ where: { id: budget.id }, data: { status: BudgetStatus.CONVERTIDO } });

      const lowStockLensIds: string[] = [];
      for (const item of created.items) {
        if (item.lensId) {
          const { nextQuantity } = await applyLensStockMovement(tx, {
            tenantId: user.tenantId,
            unitId: budget.unitId,
            lensId: item.lensId,
            type: StockMovementType.SAIDA,
            quantity: item.quantity,
            reason: `Venda #${created.id.slice(0, 8)}`,
            userId: user.id,
          });
          if (nextQuantity <= LOW_STOCK_THRESHOLD) {
            lowStockLensIds.push(item.lensId);
          }
        }
      }

      await awardLoyaltyPointsForSale(tx, {
        tenantId: user.tenantId,
        customerId: budget.customerId,
        saleId: created.id,
        saleTotal: computeItemsTotal(created.items),
      });

      return { created, lowStockLensIds };
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: budget.unitId,
      action: 'sale.created_from_budget',
      entity: 'Sale',
      entityId: sale.id,
      metadata: { budgetId: budget.id },
    });

    await notifyLowStockLenses(user.tenantId, budget.unitId, lowStockLensIds);

    return reply.code(201).send({ sale: { ...sale, ...computeSaleTotals(sale) } });
  });

  app.post('/sales/:id/payments', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = paymentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const sale = await prisma.sale.findFirst({
      where: { id, tenantId: user.tenantId },
      include: { items: true, payments: true },
    });
    if (!sale) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, sale.unitId, 'sale.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    if (sale.status === SaleStatus.CANCELADA) {
      return reply.code(409).send({ error: 'venda_cancelada' });
    }

    const { method, amount, installments, notes } = parsed.data;

    if (method === PaymentMethod.CREDIARIO) {
      try {
        await assertCreditAvailable(prisma, user.tenantId, sale.customerId, amount);
      } catch (err) {
        if (err instanceof CreditError) {
          return reply.code(400).send({ error: err.code });
        }
        throw err;
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.salePayment.create({
        data: { saleId: sale.id, method, amount, installments, notes },
      });

      const total = computeSaleTotals(sale).total;
      // CREDIARIO nao conta como recebido — venda so fecha quando o cliente paga de verdade.
      const paidSoFar = sumRealPayments(sale.payments) + (method === PaymentMethod.CREDIARIO ? 0 : amount);
      const nextStatus = paidSoFar >= total ? SaleStatus.PAGA : paidSoFar > 0 ? SaleStatus.PARCIAL : SaleStatus.ABERTA;

      return tx.sale.update({
        where: { id: sale.id },
        data: { status: nextStatus },
        include: { items: true, payments: true },
      });
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: sale.unitId,
      action: 'sale.payment_added',
      entity: 'Sale',
      entityId: sale.id,
      metadata: { method, amount },
    });

    return reply.code(201).send({ sale: { ...updated, ...computeSaleTotals(updated) } });
  });

  app.patch('/sales/:id/cancel', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const sale = await prisma.sale.findFirst({ where: { id, tenantId: user.tenantId }, include: { items: true } });
    if (!sale) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, sale.unitId, 'sale.cancel')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    if (sale.status === SaleStatus.CANCELADA) {
      return reply.code(409).send({ error: 'venda_ja_cancelada' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      for (const item of sale.items) {
        if (item.lensId) {
          await applyLensStockMovement(tx, {
            tenantId: user.tenantId,
            unitId: sale.unitId,
            lensId: item.lensId,
            type: StockMovementType.ENTRADA,
            quantity: item.quantity,
            reason: `Estorno da venda #${sale.id.slice(0, 8)} (cancelada)`,
            userId: user.id,
          });
        }
      }

      await reverseLoyaltyPointsForSale(tx, { tenantId: user.tenantId, saleId: sale.id });

      return tx.sale.update({ where: { id }, data: { status: SaleStatus.CANCELADA } });
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: sale.unitId,
      action: 'sale.cancelled',
      entity: 'Sale',
      entityId: id,
    });

    return reply.send({ sale: updated });
  });
}
