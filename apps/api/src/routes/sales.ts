import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, BudgetStatus, SaleStatus, PaymentMethod, StockMovementType, type Prisma } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { applyLensStockMovement, LOW_STOCK_THRESHOLD } from '../lib/stock';
import { computeItemsTotal, computeSaleTotals, toNumber } from '../lib/sale-totals';
import { awardLoyaltyPointsForSale, reverseLoyaltyPointsForSale } from '../lib/loyalty';
import { sendEmail, saleReceiptEmailTemplate } from '../lib/email';
import { createNotification } from '../lib/notifications';
import { applyCoupon, CouponError } from '../lib/coupons';
import { assertCreditAvailable, CreditError } from '../lib/credit';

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

    const { items, payments, couponCode, dueDate } = parsed.data;
    const total = computeItemsTotal(items);
    const paidTotal = payments.reduce((sum, p) => sum + p.amount, 0);
    const crediarioAmount = payments
      .filter((p) => p.method === PaymentMethod.CREDIARIO)
      .reduce((sum, p) => sum + p.amount, 0);

    let sale: Prisma.SaleGetPayload<{ include: { items: true; payments: true } }>;
    let lowStockLensIds: string[];
    try {
      ({ created: sale, lowStockLensIds } = await prisma.$transaction(async (tx) => {
      let couponId: string | undefined;
      let couponDiscount = 0;
      if (couponCode) {
        const applied = await applyCoupon(tx, {
          tenantId: user.tenantId,
          unitId: customer.unitId,
          code: couponCode,
          subtotal: total,
        });
        couponId = applied.couponId;
        couponDiscount = applied.discount;
      }
      const discountedTotal = total - couponDiscount;
      const status =
        paidTotal <= 0 ? SaleStatus.ABERTA : paidTotal >= discountedTotal ? SaleStatus.PAGA : SaleStatus.PARCIAL;

      if (crediarioAmount > 0) {
        await assertCreditAvailable(tx, user.tenantId, customerId, crediarioAmount);
      }

      const created = await tx.sale.create({
        data: {
          tenantId: user.tenantId,
          unitId: customer.unitId,
          customerId,
          soldByUserId: user.id,
          couponId,
          couponDiscount,
          dueDate: dueDate ? new Date(dueDate) : undefined,
          status,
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

      const lowStockLensIds: string[] = [];
      for (const item of created.items) {
        if (item.lensId) {
          const { nextQuantity } = await applyLensStockMovement(tx, {
            tenantId: user.tenantId,
            unitId: customer.unitId,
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
        customerId,
        saleId: created.id,
        saleTotal: discountedTotal,
      });

      return { created, lowStockLensIds };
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

    const saleTotals = computeSaleTotals(sale);
    if (sale.status === SaleStatus.PAGA && customer.email) {
      const tenant = await prisma.tenant.findUnique({ where: { id: user.tenantId }, select: { name: true } });
      await sendEmail({
        to: customer.email,
        subject: 'Pagamento confirmado',
        html: saleReceiptEmailTemplate(customer.name, tenant?.name ?? '', saleTotals.total, sale.id),
      });
    }

    return reply.code(201).send({ sale: { ...sale, ...saleTotals } });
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
    const paidTotal = payments.reduce((sum, p) => sum + p.amount, 0);
    const status = paidTotal <= 0 ? SaleStatus.ABERTA : paidTotal >= budgetTotal ? SaleStatus.PAGA : SaleStatus.PARCIAL;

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

    if (sale.status === SaleStatus.PAGA) {
      const customer = await prisma.customer.findUnique({ where: { id: budget.customerId } });
      if (customer?.email) {
        const tenant = await prisma.tenant.findUnique({ where: { id: user.tenantId }, select: { name: true } });
        await sendEmail({
          to: customer.email,
          subject: 'Pagamento confirmado',
          html: saleReceiptEmailTemplate(customer.name, tenant?.name ?? '', computeSaleTotals(sale).total, sale.id),
        });
      }
    }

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
      include: { items: true, payments: true, customer: true },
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

    const updated = await prisma.$transaction(async (tx) => {
      await tx.salePayment.create({
        data: { saleId: sale.id, method, amount, installments, notes },
      });

      const total = computeSaleTotals(sale).total;
      const paidSoFar = sale.payments.reduce((sum, p) => sum + toNumber(p.amount), 0) + amount;
      const nextStatus = paidSoFar >= total ? SaleStatus.PAGA : SaleStatus.PARCIAL;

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

    if (updated.status === SaleStatus.PAGA && sale.status !== SaleStatus.PAGA && sale.customer.email) {
      const tenant = await prisma.tenant.findUnique({ where: { id: user.tenantId }, select: { name: true } });
      await sendEmail({
        to: sale.customer.email,
        subject: 'Pagamento confirmado',
        html: saleReceiptEmailTemplate(sale.customer.name, tenant?.name ?? '', computeSaleTotals(updated).total, sale.id),
      });
    }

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
