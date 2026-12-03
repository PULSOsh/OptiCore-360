import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, ExpenseStatus, SaleStatus, PaymentMethod, SaleType } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { computeSaleTotals, toNumber } from '../lib/sale-totals';
import { businessMonthRange, currentBusinessMonth } from '../lib/business-calendar';

const createExpenseSchema = z.object({
  unitId: z.string().uuid(),
  description: z.string().min(1),
  category: z.string().optional(),
  amount: z.number().min(0.01),
  dueDate: z.string().datetime().optional(),
  notes: z.string().optional(),
});

const updateExpenseStatusSchema = z.object({
  status: z.nativeEnum(ExpenseStatus),
});

const summaryQuerySchema = z.object({
  month: z.string().regex(/^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$/).optional(),
  unitId: z.string().uuid().optional(),
});

function allowedUnitIds(user: NonNullable<Parameters<typeof hasPermission>[0]>, code: string): string[] {
  return user.memberships.filter((m) => hasPermission(user, m.unitId, code)).map((m) => m.unitId);
}

export async function financeRoutes(app: FastifyInstance): Promise<void> {
  app.get('/expenses', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = allowedUnitIds(user, 'financial.view');
    if (unitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const expenses = await prisma.expense.findMany({
      where: { tenantId: user.tenantId, unitId: { in: unitIds } },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({ expenses });
  });

  app.post('/expenses', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = createExpenseSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const { unitId, description, category, amount, dueDate, notes } = parsed.data;
    if (!hasPermission(user, unitId, 'financial.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const expense = await prisma.expense.create({
      data: {
        tenantId: user.tenantId,
        unitId,
        description,
        category,
        amount,
        dueDate: dueDate ? new Date(dueDate) : undefined,
        notes,
      },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId,
      action: 'expense.created',
      entity: 'Expense',
      entityId: expense.id,
    });

    return reply.code(201).send({ expense });
  });

  app.patch('/expenses/:id/status', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateExpenseStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }

    const expense = await prisma.expense.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!expense) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, expense.unitId, 'financial.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { status } = parsed.data;
    const updated = await prisma.expense.update({
      where: { id },
      data: { status, paidAt: status === ExpenseStatus.PAGO ? new Date() : expense.paidAt },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: expense.unitId,
      action: 'expense.status_changed',
      entity: 'Expense',
      entityId: id,
      metadata: { from: expense.status, to: status },
    });

    return reply.send({ expense: updated });
  });

  app.get('/finance/receivables', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = allowedUnitIds(user, 'financial.view');
    if (unitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const sales = await prisma.sale.findMany({
      where: {
        tenantId: user.tenantId,
        unitId: { in: unitIds },
        status: { in: [SaleStatus.ABERTA, SaleStatus.PARCIAL] },
      },
      include: { items: true, payments: true, customer: { select: { id: true, name: true } } },
      orderBy: { saleDate: 'desc' },
    });

    const receivables = sales
      .map((s) => ({ ...s, ...computeSaleTotals(s) }))
      .filter((s) => s.balance > 0);

    return reply.send({ receivables });
  });

  app.get('/finance/summary', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = allowedUnitIds(user, 'financial.view');
    if (unitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const parsed = summaryQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }
    const { unitId } = parsed.data;
    if (unitId && !hasPermission(user, unitId, 'financial.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const month = parsed.data.month ?? currentBusinessMonth();
    const [year, monthNumber] = month.split('-').map(Number);
    const { start: monthStart, end: monthEnd } = businessMonthRange(year, monthNumber);
    const unitScope = unitId ?? { in: unitIds };

    const [salesThisMonth, openSales, expenses, paymentsThisMonth, refundsThisMonth, expensesPaidThisMonthAgg] = await Promise.all([
      prisma.sale.findMany({
        where: {
          tenantId: user.tenantId,
          unitId: unitScope,
          status: { not: SaleStatus.CANCELADA },
          saleDate: { gte: monthStart, lt: monthEnd },
        },
        include: { items: true, payments: true },
      }),
      // Saldo em aberto de TODAS as vendas pendentes, não só as criadas este mês —
      // senão uma venda de meses anteriores ainda não paga some do KPI.
      prisma.sale.findMany({
        where: {
          tenantId: user.tenantId,
          unitId: unitScope,
          status: { in: [SaleStatus.ABERTA, SaleStatus.PARCIAL] },
        },
        include: { items: true, payments: true },
      }),
      prisma.expense.findMany({
        where: { tenantId: user.tenantId, unitId: unitScope, status: { not: ExpenseStatus.CANCELADO } },
      }),
      prisma.salePayment.findMany({
        where: {
          // CREDIARIO nao e pagamento; cancelamento da venda nao apaga pagamentos ja registrados.
          method: { not: PaymentMethod.CREDIARIO },
          createdAt: { gte: monthStart, lt: monthEnd },
          sale: { tenantId: user.tenantId, unitId: unitScope },
        },
        select: { amount: true, sale: { select: { type: true, saleDate: true, status: true } } },
      }),
      prisma.paymentRefund.findMany({
        where: {
          tenantId: user.tenantId,
          unitId: unitScope,
          voidedAt: null,
          createdAt: { gte: monthStart, lt: monthEnd },
        },
        select: { amount: true, payment: { select: { sale: { select: { type: true } } } } },
      }),
      prisma.expense.aggregate({
        _sum: { amount: true },
        where: {
          tenantId: user.tenantId,
          unitId: unitScope,
          status: ExpenseStatus.PAGO,
          paidAt: { gte: monthStart, lt: monthEnd },
        },
      }),
    ]);

    const byType: Record<SaleType, {
      revenue: number;
      received: number;
      refunded: number;
      receivedFromPeriod: number;
      receivedFromOtherPeriods: number;
      receivedFromCancelled: number;
      salesCount: number;
    }> = {
      [SaleType.VENDA]: { revenue: 0, received: 0, refunded: 0, receivedFromPeriod: 0, receivedFromOtherPeriods: 0, receivedFromCancelled: 0, salesCount: 0 },
      [SaleType.CONSERTO]: { revenue: 0, received: 0, refunded: 0, receivedFromPeriod: 0, receivedFromOtherPeriods: 0, receivedFromCancelled: 0, salesCount: 0 },
    };
    const paymentExceptions = { count: 0, amount: 0 };

    // Faturado (bruto): valor total das vendas do mês, inclui saldo ainda não recebido.
    for (const sale of salesThisMonth) {
      const bucket = byType[sale.type];
      bucket.revenue += computeSaleTotals(sale).total;
      bucket.salesCount += 1;
    }
    for (const payment of paymentsThisMonth) {
      const bucket = byType[payment.sale.type];
      const amount = toNumber(payment.amount);
      bucket.received += amount;
      if (payment.sale.status === SaleStatus.CANCELADA) {
        bucket.receivedFromCancelled += amount;
        paymentExceptions.count += 1;
        paymentExceptions.amount += amount;
      } else if (payment.sale.saleDate >= monthStart && payment.sale.saleDate < monthEnd) {
        bucket.receivedFromPeriod += amount;
      } else {
        bucket.receivedFromOtherPeriods += amount;
      }
    }
    for (const refund of refundsThisMonth) {
      byType[refund.payment.sale.type].refunded += toNumber(refund.amount);
    }

    const revenueThisMonth = Object.values(byType).reduce((sum, type) => sum + type.revenue, 0);
    // Recebido registrado: inclui pagamentos de vendas canceladas, separados para conciliacao.
    const receivedThisMonth = Object.values(byType).reduce((sum, type) => sum + type.received, 0);
    const refundsThisMonthTotal = Object.values(byType).reduce((sum, type) => sum + type.refunded, 0);
    const netReceivedThisMonth = receivedThisMonth - refundsThisMonthTotal;
    // Em aberto em qualquer venda não cancelada, de qualquer data — não só deste mês.
    const receivableOutstanding = openSales.reduce((sum, s) => sum + computeSaleTotals(s).balance, 0);
    const payablePending = expenses
      .filter((e) => e.status !== ExpenseStatus.PAGO)
      .reduce((sum, e) => sum + toNumber(e.amount), 0);
    const expensesPaidThisMonth = toNumber(expensesPaidThisMonthAgg._sum.amount ?? 0);
    // Saldo registrado: pagamentos menos estornos e despesas; nao e saldo bancario reconciliado.
    const netThisMonth = netReceivedThisMonth - expensesPaidThisMonth;

    return reply.send({
      period: { month, unitId: unitId ?? null },
      revenueThisMonth,
      receivedThisMonth,
      refundsThisMonth: refundsThisMonthTotal,
      netReceivedThisMonth,
      expensesPaidThisMonth,
      netThisMonth,
      receivableOutstanding,
      payablePending,
      // "vendas" são somente óculos/lentes; consertos permanecem em byType.CONSERTO.
      salesCountThisMonth: byType[SaleType.VENDA].salesCount,
      operationsCountThisMonth: salesThisMonth.length,
      paymentExceptions,
      byType,
    });
  });
}
