import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, ExpenseStatus, PaymentMethod, PurchaseOrderStatus, SaleStatus, SaleType } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { toNumber } from '../lib/sale-totals';

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const businessTimeZone = 'America/Fortaleza';
const dayMilliseconds = 24 * 60 * 60 * 1000;
const businessDateFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: businessTimeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const businessHourFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: businessTimeZone,
  hour: '2-digit',
  hourCycle: 'h23',
});
const businessTimeFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: businessTimeZone,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

export function isValidCalendarDate(value: string): boolean {
  if (!datePattern.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const queryDateSchema = z.string().regex(datePattern, 'data_invalida').refine(isValidCalendarDate, 'data_invalida');

const biQuerySchema = z.object({
  from: queryDateSchema.optional(),
  to: queryDateSchema.optional(),
  focusDate: queryDateSchema.optional(),
  unitId: z.string().uuid().optional(),
});

export function dayKey(date: Date): string {
  const parts = businessDateFormatter.formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)!.value;
  return `${part('year').padStart(4, '0')}-${part('month')}-${part('day')}`;
}

function utcCalendarDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function shiftCalendarDay(value: string, days: number): string {
  return new Date(utcCalendarDate(value).getTime() + days * dayMilliseconds).toISOString().slice(0, 10);
}

function monthKey(date: Date): string {
  return dayKey(date).slice(0, 7);
}

// Find the first instant of a business date; adding 24h to an instant is not
// equivalent to advancing one local calendar day when an offset changes.
export function businessDayStart(value: string): Date {
  const midnightUtc = utcCalendarDate(value).getTime();
  let low = midnightUtc - 14 * 60 * 60 * 1000;
  let high = midnightUtc + 14 * 60 * 60 * 1000;
  while (low < high) {
    const middle = low + Math.floor((high - low) / 2);
    if (dayKey(new Date(middle)) < value) low = middle + 1;
    else high = middle;
  }
  return new Date(low);
}

export function businessHour(date: Date): number {
  const hour = Number(businessHourFormatter.format(date));
  return hour === 24 ? 0 : hour;
}

export function businessWeekday(date: Date): number {
  return utcCalendarDate(dayKey(date)).getUTCDay();
}

// Keep the endpoint's ISO date-time contract while making its date part match
// the business calendar shown by the dashboard (including period.to).
export function businessIsoString(date: Date): string {
  const parts = businessTimeFormatter.formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)!.value;
  const localDate = dayKey(date);
  const localTime = `${part('hour')}:${part('minute')}:${part('second')}`;
  const localAsUtc = new Date(`${localDate}T${localTime}.000Z`).getTime();
  const offsetMinutes = Math.round((localAsUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
  const offsetSign = offsetMinutes >= 0 ? '+' : '-';
  const absoluteOffset = Math.abs(offsetMinutes);
  const offset = `${offsetSign}${String(Math.floor(absoluteOffset / 60)).padStart(2, '0')}:${String(absoluteOffset % 60).padStart(2, '0')}`;
  return `${localDate}T${localTime}.${String(date.getUTCMilliseconds()).padStart(3, '0')}${offset}`;
}

export function resolveBiPeriod(fromValue?: string, toValue?: string, now = new Date()): { from: Date; toExclusive: Date } {
  const fromKey = fromValue ?? `${dayKey(now).slice(0, 7)}-01`;
  const monthAfterFrom = utcCalendarDate(`${fromKey.slice(0, 7)}-01`);
  monthAfterFrom.setUTCMonth(monthAfterFrom.getUTCMonth() + 1);
  const toExclusiveKey = toValue ? shiftCalendarDay(toValue, 1) : monthAfterFrom.toISOString().slice(0, 10);
  return { from: businessDayStart(fromKey), toExclusive: businessDayStart(toExclusiveKey) };
}

function hourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}h`;
}

function monthLabel(key: string): string {
  const [year, month] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('pt-BR', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  });
}

export function monthRange(from: Date, toExclusive: Date): { key: string; label: string }[] {
  const result: { key: string; label: string }[] = [];
  const cursor = utcCalendarDate(`${monthKey(from)}-01`);
  const last = utcCalendarDate(`${monthKey(new Date(toExclusive.getTime() - 1))}-01`);

  while (cursor <= last) {
    const key = cursor.toISOString().slice(0, 7);
    result.push({ key, label: monthLabel(key) });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  return result;
}

function itemTotal(item: { quantity: number; unitPrice: unknown; discount: unknown }): number {
  return item.quantity * toNumber(item.unitPrice) - toNumber(item.discount);
}

export async function biRoutes(app: FastifyInstance): Promise<void> {
  app.get('/bi/dashboard', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = biQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'filtros_invalidos', details: parsed.error.flatten() });
    }

    const visibleMemberships = user.memberships.filter((membership) => hasPermission(user, membership.unitId, 'bi.view'));
    const visibleUnitIds = visibleMemberships.map((membership) => membership.unitId);
    if (visibleUnitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { from: fromValue, to: toValue, focusDate: focusDateValue, unitId } = parsed.data;
    if (unitId && !visibleUnitIds.includes(unitId)) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const now = new Date();
    const { from, toExclusive } = resolveBiPeriod(fromValue, toValue, now);
    if (Number.isNaN(from.getTime()) || Number.isNaN(toExclusive.getTime()) || from >= toExclusive) {
      return reply.code(400).send({ error: 'periodo_invalido' });
    }

    const unitIds = unitId ? [unitId] : visibleUnitIds;
    const focusDate = focusDateValue ?? dayKey(now);
    const focusStart = businessDayStart(focusDate);
    const focusEnd = businessDayStart(shiftCalendarDay(focusDate, 1));
    const [units, sales, payments, refunds, paidExpenses, pendingExpenses, receivedPurchases, openSales, newCustomers, serviceOrders, leads, lowStock, focusSales, focusPayments, focusRefunds, focusOrders] = await Promise.all([
      prisma.unit.findMany({
        where: { tenantId: user.tenantId, id: { in: unitIds } },
        select: { id: true, name: true, type: true },
        orderBy: { name: 'asc' },
      }),
      prisma.sale.findMany({
        where: {
          tenantId: user.tenantId,
          unitId: { in: unitIds },
          status: { not: SaleStatus.CANCELADA },
          saleDate: { gte: from, lt: toExclusive },
        },
        select: {
          unitId: true,
          soldByUserId: true,
          couponDiscount: true,
          saleDate: true,
          createdAt: true,
          type: true,
          customerId: true,
          dueDate: true,
          customer: { select: { id: true, name: true, createdAt: true } },
          soldBy: { select: { id: true, name: true } },
          items: { select: { description: true, quantity: true, unitPrice: true, discount: true } },
        },
      }),
      prisma.salePayment.findMany({
        where: {
          method: { not: PaymentMethod.CREDIARIO },
          createdAt: { gte: from, lt: toExclusive },
          sale: { tenantId: user.tenantId, unitId: { in: unitIds } },
        },
        select: { amount: true, method: true, createdAt: true, sale: { select: { unitId: true, status: true } } },
      }),
      prisma.paymentRefund.findMany({
        where: {
          tenantId: user.tenantId,
          unitId: { in: unitIds },
          voidedAt: null,
          createdAt: { gte: from, lt: toExclusive },
        },
        select: { amount: true, unitId: true, createdAt: true },
      }),
      prisma.expense.findMany({
        where: {
          tenantId: user.tenantId,
          unitId: { in: unitIds },
          status: ExpenseStatus.PAGO,
          paidAt: { gte: from, lt: toExclusive },
        },
        select: { unitId: true, amount: true, paidAt: true, category: true },
      }),
      prisma.expense.findMany({
        where: { tenantId: user.tenantId, unitId: { in: unitIds }, status: { notIn: [ExpenseStatus.PAGO, ExpenseStatus.CANCELADO] } },
        select: { unitId: true, amount: true },
      }),
      prisma.purchaseOrder.findMany({
        where: {
          tenantId: user.tenantId,
          unitId: { in: unitIds },
          status: PurchaseOrderStatus.RECEBIDO,
          receivedAt: { gte: from, lt: toExclusive },
        },
        select: { unitId: true, receivedAt: true, items: { select: { quantity: true, unitCost: true } } },
      }),
      prisma.sale.findMany({
        where: {
          tenantId: user.tenantId,
          unitId: { in: unitIds },
          status: { in: [SaleStatus.ABERTA, SaleStatus.PARCIAL] },
        },
        select: {
          unitId: true,
          saleDate: true,
          dueDate: true,
          couponDiscount: true,
          customer: { select: { name: true } },
          items: { select: { quantity: true, unitPrice: true, discount: true } },
          payments: { select: { amount: true, method: true } },
        },
      }),
      prisma.customer.findMany({
        where: { tenantId: user.tenantId, unitId: { in: unitIds }, createdAt: { gte: from, lt: toExclusive } },
        select: { id: true, unitId: true },
      }),
      prisma.serviceOrder.findMany({
        where: { tenantId: user.tenantId, unitId: { in: unitIds }, createdAt: { gte: from, lt: toExclusive } },
        select: { unitId: true, status: true, workflow: true },
      }),
      prisma.lead.findMany({
        where: { tenantId: user.tenantId, unitId: { in: unitIds }, createdAt: { gte: from, lt: toExclusive } },
        select: { unitId: true, stage: true, estimatedValue: true },
      }),
      prisma.lensStock.findMany({
        where: { tenantId: user.tenantId, unitId: { in: unitIds }, quantity: { lte: 3 } },
        select: { unitId: true, quantity: true, lens: { select: { manufacturer: true, line: true } } },
        orderBy: { quantity: 'asc' },
        take: 24,
      }),
      prisma.sale.findMany({
        where: {
          tenantId: user.tenantId,
          unitId: { in: unitIds },
          status: { not: SaleStatus.CANCELADA },
          saleDate: { gte: focusStart, lt: focusEnd },
        },
        select: {
          unitId: true,
          saleDate: true,
          createdAt: true,
          type: true,
          couponDiscount: true,
          items: { select: { description: true, quantity: true, unitPrice: true, discount: true } },
        },
      }),
      prisma.salePayment.findMany({
        where: {
          method: { not: PaymentMethod.CREDIARIO },
          createdAt: { gte: focusStart, lt: focusEnd },
          sale: { tenantId: user.tenantId, unitId: { in: unitIds } },
        },
        select: { amount: true },
      }),
      prisma.paymentRefund.findMany({
        where: {
          tenantId: user.tenantId,
          unitId: { in: unitIds },
          voidedAt: null,
          createdAt: { gte: focusStart, lt: focusEnd },
        },
        select: { amount: true },
      }),
      prisma.serviceOrder.findMany({
        where: { tenantId: user.tenantId, unitId: { in: unitIds }, status: { not: 'CANCELADA' }, expectedDate: { gte: focusStart, lt: focusEnd } },
        select: { id: true },
      }),
    ]);

    const months = monthRange(from, toExclusive);
    const trendByMonth = new Map(
      months.map((month) => [
        month.key,
        { ...month, revenue: 0, goalRevenue: 0, received: 0, refunds: 0, expenses: 0, purchases: 0, salesCount: 0 },
      ]),
    );
    const unitById = new Map(
      units.map((unit) => [
        unit.id,
        {
          unitId: unit.id,
          unitName: unit.name,
          revenue: 0,
          goalRevenue: 0,
          received: 0,
          refunds: 0,
          expenses: 0,
          purchases: 0,
          pendingExpenses: 0,
          salesCount: 0,
          target: 0,
          newCustomers: 0,
          activeCustomers: 0,
          serviceOrders: 0,
          newLeads: 0,
          wonLeads: 0,
          stockAlerts: 0,
        },
      ]),
    );
    const sellerTotals = new Map<string, { userId: string | null; userName: string; total: number; salesCount: number }>();
    const paymentMix = new Map<string, number>();
    const salesByType = new Map<string, { type: string; total: number; salesCount: number }>();
    const productTotals = new Map<string, { description: string; quantity: number; total: number }>();
    const expenseCategories = new Map<string, number>();
    const serviceOrderStatuses = new Map<string, number>();
    const activeCustomerIds = new Set<string>();
    const activeCustomersByUnit = new Map<string, Set<string>>();
    const existingCustomerIds = new Set<string>();
    let leadEstimatedValue = 0;
    let wonLeadEstimatedValue = 0;
    const dailyTotals = new Map<string, { date: string; revenue: number; salesCount: number; opticalRevenue: number; opticalSalesCount: number }>();
    const weekdayLabels = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
    const weekdayTotals = weekdayLabels.map((label, weekday) => ({ weekday, label, revenue: 0, salesCount: 0, opticalRevenue: 0, opticalSalesCount: 0 }));
    const hourTotals = Array.from({ length: 24 }, (_, hour) => ({ hour, label: hourLabel(hour), revenue: 0, salesCount: 0, opticalRevenue: 0, opticalSalesCount: 0 }));

    for (const sale of sales) {
      const total = sale.items.reduce((sum, item) => sum + itemTotal(item), 0) - toNumber(sale.couponDiscount);
      const unit = unitById.get(sale.unitId);
      const month = trendByMonth.get(monthKey(sale.saleDate));
      if (unit) {
        unit.revenue += total;
        if (sale.type === SaleType.VENDA) unit.goalRevenue += total;
        unit.salesCount += 1;
      }
      if (month) {
        month.revenue += total;
        if (sale.type === SaleType.VENDA) month.goalRevenue += total;
        month.salesCount += 1;
      }

      const date = dayKey(sale.saleDate);
      const daily = dailyTotals.get(date) ?? { date, revenue: 0, salesCount: 0, opticalRevenue: 0, opticalSalesCount: 0 };
      daily.revenue += total;
      daily.salesCount += 1;
      if (sale.type === SaleType.VENDA) {
        daily.opticalRevenue += total;
        daily.opticalSalesCount += 1;
      }
      dailyTotals.set(date, daily);
      const weekday = weekdayTotals[businessWeekday(sale.saleDate)];
      weekday.revenue += total;
      weekday.salesCount += 1;
      if (sale.type === SaleType.VENDA) {
        weekday.opticalRevenue += total;
        weekday.opticalSalesCount += 1;
      }
      const hour = hourTotals[businessHour(sale.createdAt)];
      hour.revenue += total;
      hour.salesCount += 1;
      if (sale.type === SaleType.VENDA) {
        hour.opticalRevenue += total;
        hour.opticalSalesCount += 1;
      }

      const typeMetric = salesByType.get(sale.type) ?? { type: sale.type, total: 0, salesCount: 0 };
      typeMetric.total += total;
      typeMetric.salesCount += 1;
      salesByType.set(sale.type, typeMetric);
      activeCustomerIds.add(sale.customerId);
      const unitCustomers = activeCustomersByUnit.get(sale.unitId) ?? new Set<string>();
      unitCustomers.add(sale.customerId);
      activeCustomersByUnit.set(sale.unitId, unitCustomers);
      if (sale.customer.createdAt < from) existingCustomerIds.add(sale.customerId);

      for (const item of sale.items) {
        const description = item.description.trim() || 'Item sem descrição';
        const productKey = description.toLocaleLowerCase('pt-BR');
        const product = productTotals.get(productKey) ?? { description, quantity: 0, total: 0 };
        product.quantity += item.quantity;
        product.total += itemTotal(item);
        productTotals.set(productKey, product);
      }

      const sellerId = sale.soldByUserId ?? null;
      const sellerKey = sellerId ?? 'unassigned';
      const seller = sellerTotals.get(sellerKey) ?? {
        userId: sellerId,
        userName: sale.soldBy?.name ?? 'Venda sem vendedor',
        total: 0,
        salesCount: 0,
      };
      seller.total += total;
      seller.salesCount += 1;
      sellerTotals.set(sellerKey, seller);
    }

    let cancelledPaymentCount = 0;
    let cancelledPaymentAmount = 0;
    for (const payment of payments) {
      const amount = toNumber(payment.amount);
      if (payment.sale.status === SaleStatus.CANCELADA) {
        cancelledPaymentCount += 1;
        cancelledPaymentAmount += amount;
      }
      const unit = unitById.get(payment.sale.unitId);
      const month = trendByMonth.get(monthKey(payment.createdAt));
      if (unit) unit.received += amount;
      if (month) month.received += amount;
      paymentMix.set(payment.method, (paymentMix.get(payment.method) ?? 0) + amount);
    }

    for (const refund of refunds) {
      const amount = toNumber(refund.amount);
      const unit = unitById.get(refund.unitId);
      const month = trendByMonth.get(monthKey(refund.createdAt));
      if (unit) unit.refunds += amount;
      if (month) month.refunds += amount;
    }

    for (const expense of paidExpenses) {
      const amount = toNumber(expense.amount);
      const unit = unitById.get(expense.unitId);
      const month = expense.paidAt ? trendByMonth.get(monthKey(expense.paidAt)) : undefined;
      if (unit) unit.expenses += amount;
      if (month) month.expenses += amount;
      expenseCategories.set(expense.category?.trim() || 'Sem categoria', (expenseCategories.get(expense.category?.trim() || 'Sem categoria') ?? 0) + amount);
    }

    for (const expense of pendingExpenses) {
      const unit = unitById.get(expense.unitId);
      if (unit) unit.pendingExpenses += toNumber(expense.amount);
    }

    for (const purchase of receivedPurchases) {
      const amount = purchase.items.reduce((sum, item) => sum + item.quantity * toNumber(item.unitCost), 0);
      const unit = unitById.get(purchase.unitId);
      const month = purchase.receivedAt ? trendByMonth.get(monthKey(purchase.receivedAt)) : undefined;
      if (unit) unit.purchases += amount;
      if (month) month.purchases += amount;
    }

    for (const customer of newCustomers) {
      const unit = unitById.get(customer.unitId);
      if (unit) unit.newCustomers += 1;
    }

    for (const order of serviceOrders) {
      const unit = unitById.get(order.unitId);
      if (unit) unit.serviceOrders += 1;
      serviceOrderStatuses.set(order.status, (serviceOrderStatuses.get(order.status) ?? 0) + 1);
    }

    for (const lead of leads) {
      const unit = unitById.get(lead.unitId);
      if (unit) {
        unit.newLeads += 1;
        if (lead.stage === 'GANHO') unit.wonLeads += 1;
      }
      const estimatedValue = toNumber(lead.estimatedValue ?? 0);
      leadEstimatedValue += estimatedValue;
      if (lead.stage === 'GANHO') wonLeadEstimatedValue += estimatedValue;
    }

    for (const stock of lowStock) {
      const unit = unitById.get(stock.unitId);
      if (unit) unit.stockAlerts += 1;
    }

    const goalFilters = months.map((month) => {
      const [year, monthNumber] = month.key.split('-').map(Number);
      return { year, month: monthNumber };
    });
    const goals = await prisma.salesGoal.findMany({
      where: { tenantId: user.tenantId, unitId: { in: unitIds }, OR: goalFilters },
      select: { unitId: true, targetAmount: true },
    });
    for (const goal of goals) {
      const unit = unitById.get(goal.unitId);
      if (unit) unit.target += toNumber(goal.targetAmount);
    }

    for (const unit of unitById.values()) {
      unit.activeCustomers = activeCustomersByUnit.get(unit.unitId)?.size ?? 0;
    }

    const unitMetrics = Array.from(unitById.values()).map((unit) => ({
      ...unit,
      netReceived: unit.received - unit.refunds,
      estimatedResult: unit.revenue - unit.expenses,
      cashResult: unit.received - unit.refunds - unit.expenses,
      averageTicket: unit.salesCount > 0 ? unit.revenue / unit.salesCount : 0,
      achievementPercent: unit.target > 0 ? (unit.goalRevenue / unit.target) * 100 : null,
    }));
    const summary = unitMetrics.reduce(
      (acc, unit) => ({
        revenue: acc.revenue + unit.revenue,
        goalRevenue: acc.goalRevenue + unit.goalRevenue,
        received: acc.received + unit.received,
        refunds: acc.refunds + unit.refunds,
        netReceived: acc.netReceived + unit.netReceived,
        expenses: acc.expenses + unit.expenses,
        purchases: acc.purchases + unit.purchases,
        pendingExpenses: acc.pendingExpenses + unit.pendingExpenses,
        salesCount: acc.salesCount + unit.salesCount,
        target: acc.target + unit.target,
        newCustomers: acc.newCustomers + unit.newCustomers,
        activeCustomers: acc.activeCustomers + unit.activeCustomers,
        serviceOrders: acc.serviceOrders + unit.serviceOrders,
        newLeads: acc.newLeads + unit.newLeads,
        wonLeads: acc.wonLeads + unit.wonLeads,
        stockAlerts: acc.stockAlerts + unit.stockAlerts,
      }),
      { revenue: 0, goalRevenue: 0, received: 0, refunds: 0, netReceived: 0, expenses: 0, purchases: 0, pendingExpenses: 0, salesCount: 0, target: 0, newCustomers: 0, activeCustomers: 0, serviceOrders: 0, newLeads: 0, wonLeads: 0, stockAlerts: 0 },
    );

    const today = utcCalendarDate(dayKey(now));
    const receivableAging = { overdue: 0, dueIn7Days: 0, dueIn8To30Days: 0, dueAfter30Days: 0, withoutDueDate: 0, total: 0 };
    const receivables = openSales
      .map((sale) => {
        const total = Math.max(0, sale.items.reduce((sum, item) => sum + itemTotal(item), 0) - toNumber(sale.couponDiscount));
        const paid = sale.payments.filter((payment) => payment.method !== PaymentMethod.CREDIARIO).reduce((sum, payment) => sum + toNumber(payment.amount), 0);
        const balance = Math.max(0, total - paid);
        const daysUntilDue = sale.dueDate
          ? Math.round((utcCalendarDate(dayKey(sale.dueDate)).getTime() - today.getTime()) / dayMilliseconds)
          : null;
        if (daysUntilDue === null) receivableAging.withoutDueDate += balance;
        else if (daysUntilDue < 0) receivableAging.overdue += balance;
        else if (daysUntilDue <= 7) receivableAging.dueIn7Days += balance;
        else if (daysUntilDue <= 30) receivableAging.dueIn8To30Days += balance;
        else receivableAging.dueAfter30Days += balance;
        receivableAging.total += balance;
        return {
          customerName: sale.customer.name,
          unitName: unitById.get(sale.unitId)?.unitName ?? 'Unidade',
          saleDate: sale.saleDate,
          dueDate: sale.dueDate,
          balance,
          daysUntilDue,
        };
      })
      .filter((sale) => sale.balance > 0)
      .sort((a, b) => b.balance - a.balance)
      .slice(0, 10);

    const focusProductTotals = new Map<string, { description: string; quantity: number; total: number }>();
    const focusOpticalProductTotals = new Map<string, { description: string; quantity: number; total: number }>();
    const focusHourTotals = Array.from({ length: 24 }, (_, hour) => ({ hour, label: hourLabel(hour), revenue: 0, salesCount: 0, opticalRevenue: 0, opticalSalesCount: 0 }));
    let focusRevenue = 0;
    let focusOpticalRevenue = 0;
    let focusOpticalSalesCount = 0;
    for (const sale of focusSales) {
      const total = sale.items.reduce((sum, item) => sum + itemTotal(item), 0) - toNumber(sale.couponDiscount);
      focusRevenue += total;
      const hour = focusHourTotals[businessHour(sale.createdAt)];
      hour.revenue += total;
      hour.salesCount += 1;
      const isOpticalSale = sale.type === SaleType.VENDA;
      if (isOpticalSale) {
        focusOpticalRevenue += total;
        focusOpticalSalesCount += 1;
        hour.opticalRevenue += total;
        hour.opticalSalesCount += 1;
      }
      for (const item of sale.items) {
        const description = item.description.trim() || 'Item sem descrição';
        const key = description.toLocaleLowerCase('pt-BR');
        const product = focusProductTotals.get(key) ?? { description, quantity: 0, total: 0 };
        product.quantity += item.quantity;
        product.total += itemTotal(item);
        focusProductTotals.set(key, product);
        if (isOpticalSale) {
          const opticalProduct = focusOpticalProductTotals.get(key) ?? { description, quantity: 0, total: 0 };
          opticalProduct.quantity += item.quantity;
          opticalProduct.total += itemTotal(item);
          focusOpticalProductTotals.set(key, opticalProduct);
        }
      }
    }
    const focusPeakHour = focusHourTotals.filter((hour) => hour.salesCount > 0).sort((a, b) => b.revenue - a.revenue)[0] ?? null;
    const focusOpticalPeakHour = focusHourTotals.filter((hour) => hour.opticalSalesCount > 0).sort((a, b) => b.opticalRevenue - a.opticalRevenue)[0] ?? null;
    const focusReceived = focusPayments.reduce((sum, payment) => sum + toNumber(payment.amount), 0);
    const focusRefunded = focusRefunds.reduce((sum, refund) => sum + toNumber(refund.amount), 0);

    return reply.send({
      period: { from: businessIsoString(from), to: businessIsoString(new Date(toExclusive.getTime() - 1)) },
      focusDate,
      selectedUnitId: unitId ?? null,
      units: units.map((unit) => ({ id: unit.id, name: unit.name, type: unit.type })),
      summary: {
        ...summary,
        estimatedResult: summary.revenue - summary.expenses,
        cashResult: summary.netReceived - summary.expenses,
        averageTicket: summary.salesCount > 0 ? summary.revenue / summary.salesCount : 0,
        achievementPercent: summary.target > 0 ? (summary.goalRevenue / summary.target) * 100 : null,
        marginPercent: summary.revenue > 0 ? ((summary.revenue - summary.expenses) / summary.revenue) * 100 : null,
      },
      trend: Array.from(trendByMonth.values()).map((month) => ({
        ...month,
        netReceived: month.received - month.refunds,
        cashResult: month.received - month.refunds - month.expenses,
        estimatedResult: month.revenue - month.expenses,
      })),
      unitMetrics: unitMetrics.sort((a, b) => b.revenue - a.revenue),
      sellers: Array.from(sellerTotals.values()).sort((a, b) => b.total - a.total).slice(0, 8),
      salesByType: Array.from(salesByType.values()).sort((a, b) => b.total - a.total),
      topProducts: Array.from(productTotals.values()).sort((a, b) => b.total - a.total).slice(0, 10),
      expenseCategories: Array.from(expenseCategories.entries()).map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total),
      serviceOrderStatuses: Array.from(serviceOrderStatuses.entries()).map(([status, total]) => ({ status, total })).sort((a, b) => b.total - a.total),
      leads: { total: leads.length, won: summary.wonLeads, estimatedValue: leadEstimatedValue, wonEstimatedValue: wonLeadEstimatedValue },
      customers: { new: newCustomers.length, active: activeCustomerIds.size, existing: existingCustomerIds.size },
      receivables: { ...receivableAging, items: receivables },
      lowStock: lowStock.map((stock) => ({ unitId: stock.unitId, unitName: unitById.get(stock.unitId)?.unitName ?? 'Unidade', quantity: stock.quantity, label: `${stock.lens.manufacturer} ${stock.lens.line}` })).sort((a, b) => a.quantity - b.quantity),
      today: {
        date: focusDate,
        revenue: focusRevenue,
        received: focusReceived,
        refunds: focusRefunded,
        netReceived: focusReceived - focusRefunded,
        salesCount: focusSales.length,
        averageTicket: focusSales.length > 0 ? focusRevenue / focusSales.length : 0,
        opticalRevenue: focusOpticalRevenue,
        opticalSalesCount: focusOpticalSalesCount,
        opticalAverageTicket: focusOpticalSalesCount > 0 ? focusOpticalRevenue / focusOpticalSalesCount : 0,
        serviceOrders: focusOrders.length,
        peakHour: focusPeakHour,
        opticalPeakHour: focusOpticalPeakHour,
        byHour: focusHourTotals,
        topProducts: Array.from(focusProductTotals.values()).sort((a, b) => b.total - a.total).slice(0, 5),
        opticalTopProducts: Array.from(focusOpticalProductTotals.values()).sort((a, b) => b.total - a.total).slice(0, 5),
      },
      dailyPerformance: Array.from(dailyTotals.values()).sort((a, b) => b.opticalRevenue - a.opticalRevenue || b.revenue - a.revenue).slice(0, 14),
      weekdayPerformance: weekdayTotals,
      hourPerformance: hourTotals,
      activityNote: 'Os rankings de vendas usam somente óculos e lentes e a data da venda. O faturamento total mantém consertos separados como operação. Horários usam a hora real de registro em Fortaleza, pois a data de competência pode ser alterada.',
      paymentMix: Array.from(paymentMix.entries())
        .map(([method, total]) => ({ method, total }))
        .sort((a, b) => b.total - a.total),
      paymentExceptions: { count: cancelledPaymentCount, amount: cancelledPaymentAmount },
      dataQuality: {
        estimatedMargin: true,
        note: 'O caixa indicativo desconta estornos registrados e despesas pagas; não equivale à conciliação bancária. Compras recebidas são mostradas à parte: não há data de pagamento vinculada e elas podem já constar nas despesas. A margem não é lucro contábil nem custo real da mercadoria vendida.',
      },
    });
  });
}
