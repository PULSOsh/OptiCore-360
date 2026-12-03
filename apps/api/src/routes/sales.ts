import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  prisma,
  BudgetStatus,
  SaleStatus,
  SaleType,
  PaymentMethod,
  InstallmentStatus,
  StockMovementType,
  type Prisma,
} from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { applyLensStockMovement, LOW_STOCK_THRESHOLD } from '../lib/stock';
import { computeItemsTotal, computeSaleTotals, sumRealPayments, toNumber } from '../lib/sale-totals';
import { awardLoyaltyPointsForSale, reverseLoyaltyPointsForSale } from '../lib/loyalty';
import { createNotification } from '../lib/notifications';
import { createDirectSale, inferSaleType, CouponError, CreditError } from '../lib/sale-creation';
import { assertCreditAvailable } from '../lib/credit';
import { buildInstallmentPlan } from '../lib/installments';
import { isValidCalendarDate, shiftCalendarDay, startOfBusinessDay } from '../lib/business-calendar';

const SALE_INCLUDE = { items: true, payments: true, installments: true } as const;
const saleDateSchema = z.string().refine(isValidCalendarDate, 'data_invalida');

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
  // Vencimento da 1a parcela — so usado quando method = CREDIARIO.
  firstInstallmentDueDate: z.string().datetime().optional(),
});

const payInstallmentSchema = z.object({
  method: z.nativeEnum(PaymentMethod),
  amount: z.number().min(0.01).optional(),
  notes: z.string().optional(),
});

const convertBudgetSchema = z.object({
  payments: z.array(paymentSchema).default([]),
  saleDate: saleDateSchema.optional(),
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
  saleDate: saleDateSchema.optional(),
});

function toSaleDate(value?: string): Date | undefined {
  return value ? new Date(`${value}T12:00:00.000Z`) : undefined;
}

function toSaleBoundary(value: string | undefined, endOfDay: boolean): Date | undefined {
  if (!value) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    if (!isValidCalendarDate(value)) return new Date(NaN);
    const boundary = startOfBusinessDay(endOfDay ? shiftCalendarDay(value, 1) : value);
    return endOfDay ? new Date(boundary.getTime() - 1) : boundary;
  }
  const date = new Date(value);
  if (endOfDay) date.setHours(23, 59, 59, 999);
  return date;
}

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
      include: SALE_INCLUDE,
      orderBy: { saleDate: 'desc' },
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

    const { type, items, payments, couponCode, dueDate, saleDate } = parsed.data;

    let sale: Prisma.SaleGetPayload<{ include: { items: true; payments: true } }>;
    let lowStockLensIds: string[];
    try {
      ({ sale, lowStockLensIds } = await createDirectSale({
        tenantId: user.tenantId,
        unitId: customer.unitId,
        customerId,
        soldByUserId: user.id,
        type,
        saleDate: toSaleDate(saleDate),
        items,
        payments: payments.map((p) => ({
          ...p,
          firstInstallmentDueDate: p.firstInstallmentDueDate ? new Date(p.firstInstallmentDueDate) : undefined,
        })),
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
    if (query.unitId && !unitIds.includes(query.unitId)) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    const unitId = query.unitId;
    const from = toSaleBoundary(query.from, false);
    const to = toSaleBoundary(query.to, true);
    if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime())) || (from && to && from > to)) {
      return reply.code(400).send({ error: 'periodo_invalido' });
    }

    const where = {
      tenantId: user.tenantId,
      unitId: unitId ? unitId : { in: unitIds },
      ...(type ? { type } : {}),
      ...(query.sellerId ? { soldByUserId: query.sellerId } : {}),
      ...(from || to
        ? {
            saleDate: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
      ...(query.search
        ? { customer: { name: { contains: query.search, mode: 'insensitive' as const } } }
        : {}),
    };
    const [sales, totalCount] = await Promise.all([
      prisma.sale.findMany({
        where,
        include: {
          ...SALE_INCLUDE,
          customer: { select: { id: true, name: true } },
          soldBy: { select: { id: true, name: true } },
        },
        orderBy: { saleDate: 'desc' },
        take: 300,
      }),
      prisma.sale.count({ where }),
    ]);

    return reply.send({ sales: sales.map((s) => ({ ...s, ...computeSaleTotals(s) })), totalCount });
  });

  app.get('/sales/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const sale = await prisma.sale.findFirst({
      where: { id, tenantId: user.tenantId },
      include: {
        items: { include: { frame: true, lens: true } },
        payments: true,
        installments: { orderBy: { number: 'asc' } },
        customer: true,
      },
    });
    if (!sale) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, sale.unitId, 'sale.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    return reply.send({ sale: { ...sale, ...computeSaleTotals(sale) } });
  });

  app.patch('/sales/:id/date', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = z
      .object({
        saleDate: saleDateSchema,
      })
      .safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'data_venda_invalida', details: parsed.error.flatten() });
    }

    const sale = await prisma.sale.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!sale) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, sale.unitId, 'sale.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const updated = await prisma.sale.update({
      where: { id: sale.id },
      data: { saleDate: toSaleDate(parsed.data.saleDate) },
      include: SALE_INCLUDE,
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: sale.unitId,
      action: 'sale.date_changed',
      entity: 'Sale',
      entityId: sale.id,
      metadata: { from: sale.saleDate.toISOString(), to: updated.saleDate.toISOString() },
    });

    return reply.send({ sale: { ...updated, ...computeSaleTotals(updated) } });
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

    const { payments, saleDate } = parsed.data;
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
          type: inferSaleType(budget.items),
          saleDate: toSaleDate(saleDate),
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
        },
        include: { items: true },
      });

      const createdPayments = [];
      for (const p of payments) {
        const paymentRow = await tx.salePayment.create({
          data: { saleId: created.id, method: p.method, amount: p.amount, installments: p.installments, notes: p.notes },
        });
        createdPayments.push(paymentRow);

        if (p.method === PaymentMethod.CREDIARIO) {
          const firstDue = p.firstInstallmentDueDate
            ? new Date(p.firstInstallmentDueDate)
            : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
          const plan = buildInstallmentPlan(p.amount, p.installments, firstDue);
          await tx.installment.createMany({
            data: plan.map((row) => ({
              tenantId: user.tenantId,
              saleId: created.id,
              paymentId: paymentRow.id,
              number: row.number,
              amount: row.amount,
              dueDate: row.dueDate,
            })),
          });
        }
      }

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

      return { created: { ...created, payments: createdPayments }, lowStockLensIds };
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

    const { method, amount, installments, notes, firstInstallmentDueDate } = parsed.data;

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
      const paymentRow = await tx.salePayment.create({
        data: { saleId: sale.id, method, amount, installments, notes },
      });

      if (method === PaymentMethod.CREDIARIO) {
        const firstDue = firstInstallmentDueDate
          ? new Date(firstInstallmentDueDate)
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        const plan = buildInstallmentPlan(amount, installments, firstDue);
        await tx.installment.createMany({
          data: plan.map((row) => ({
            tenantId: user.tenantId,
            saleId: sale.id,
            paymentId: paymentRow.id,
            number: row.number,
            amount: row.amount,
            dueDate: row.dueDate,
          })),
        });
      }

      const total = computeSaleTotals(sale).total;
      // CREDIARIO nao conta como recebido — venda so fecha quando o cliente paga de verdade.
      const paidSoFar = sumRealPayments(sale.payments) + (method === PaymentMethod.CREDIARIO ? 0 : amount);
      const nextStatus = paidSoFar >= total ? SaleStatus.PAGA : paidSoFar > 0 ? SaleStatus.PARCIAL : SaleStatus.ABERTA;

      return tx.sale.update({
        where: { id: sale.id },
        data: { status: nextStatus },
        include: SALE_INCLUDE,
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

  app.patch('/installments/:id/pay', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = payInstallmentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const installment = await prisma.installment.findFirst({
      where: { id, tenantId: user.tenantId },
      include: { sale: { include: { items: true, payments: true } } },
    });
    if (!installment) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, installment.sale.unitId, 'sale.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    if (installment.status === InstallmentStatus.PAGO) {
      return reply.code(409).send({ error: 'parcela_ja_paga' });
    }
    if (installment.sale.status === SaleStatus.CANCELADA) {
      return reply.code(409).send({ error: 'venda_cancelada' });
    }

    const { method, notes } = parsed.data;
    const amount = parsed.data.amount ?? toNumber(installment.amount);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.salePayment.create({
        data: { saleId: installment.saleId, method, amount, installments: 1, notes },
      });

      await tx.installment.update({
        where: { id: installment.id },
        data: { status: InstallmentStatus.PAGO, paidAt: new Date() },
      });

      const sale = installment.sale;
      const total = computeSaleTotals(sale).total;
      const paidSoFar = sumRealPayments(sale.payments) + (method === PaymentMethod.CREDIARIO ? 0 : amount);
      const nextStatus = paidSoFar >= total ? SaleStatus.PAGA : paidSoFar > 0 ? SaleStatus.PARCIAL : SaleStatus.ABERTA;

      return tx.sale.update({
        where: { id: sale.id },
        data: { status: nextStatus },
        include: SALE_INCLUDE,
      });
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: installment.sale.unitId,
      action: 'installment.paid',
      entity: 'Installment',
      entityId: installment.id,
      metadata: { saleId: installment.saleId, method, amount },
    });

    return reply.send({ sale: { ...updated, ...computeSaleTotals(updated) } });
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
