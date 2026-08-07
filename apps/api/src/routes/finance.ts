import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, ExpenseStatus, SaleStatus, PaymentMethod } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { computeSaleTotals, toNumber } from '../lib/sale-totals';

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
      orderBy: { createdAt: 'desc' },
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

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const [salesThisMonth, openSales, expenses, paymentsThisMonthAgg, expensesPaidThisMonthAgg] = await Promise.all([
      prisma.sale.findMany({
        where: {
          tenantId: user.tenantId,
          unitId: { in: unitIds },
          status: { not: SaleStatus.CANCELADA },
          createdAt: { gte: monthStart, lt: monthEnd },
        },
        include: { items: true, payments: true },
      }),
      // Saldo em aberto de TODAS as vendas pendentes, não só as criadas este mês —
      // senão uma venda de meses anteriores ainda não paga some do KPI.
      prisma.sale.findMany({
        where: {
          tenantId: user.tenantId,
          unitId: { in: unitIds },
          status: { in: [SaleStatus.ABERTA, SaleStatus.PARCIAL] },
        },
        include: { items: true, payments: true },
      }),
      prisma.expense.findMany({
        where: { tenantId: user.tenantId, unitId: { in: unitIds }, status: { not: ExpenseStatus.CANCELADO } },
      }),
      prisma.salePayment.aggregate({
        _sum: { amount: true },
        where: {
          // CREDIARIO nao e caixa recebido, e divida do cliente — nao entra no "recebido real".
          method: { not: PaymentMethod.CREDIARIO },
          createdAt: { gte: monthStart, lt: monthEnd },
          sale: { tenantId: user.tenantId, unitId: { in: unitIds } },
        },
      }),
      prisma.expense.aggregate({
        _sum: { amount: true },
        where: {
          tenantId: user.tenantId,
          unitId: { in: unitIds },
          status: ExpenseStatus.PAGO,
          paidAt: { gte: monthStart, lt: monthEnd },
        },
      }),
    ]);

    // Faturado (bruto): valor total das vendas do mês, inclui saldo ainda não recebido.
    const revenueThisMonth = salesThisMonth.reduce((sum, s) => sum + computeSaleTotals(s).total, 0);
    // Recebido (real): dinheiro que efetivamente entrou no caixa este mês.
    const receivedThisMonth = toNumber(paymentsThisMonthAgg._sum.amount ?? 0);
    // Em aberto em qualquer venda não cancelada, de qualquer data — não só deste mês.
    const receivableOutstanding = openSales.reduce((sum, s) => sum + computeSaleTotals(s).balance, 0);
    const payablePending = expenses
      .filter((e) => e.status !== ExpenseStatus.PAGO)
      .reduce((sum, e) => sum + toNumber(e.amount), 0);
    const expensesPaidThisMonth = toNumber(expensesPaidThisMonthAgg._sum.amount ?? 0);
    // Saldo real do mês: o que efetivamente entrou menos o que efetivamente saiu — não conta o que só está "a receber".
    const netThisMonth = receivedThisMonth - expensesPaidThisMonth;

    return reply.send({
      revenueThisMonth,
      receivedThisMonth,
      expensesPaidThisMonth,
      netThisMonth,
      receivableOutstanding,
      payablePending,
      salesCountThisMonth: salesThisMonth.length,
    });
  });
}
