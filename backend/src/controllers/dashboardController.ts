import type { Request, Response } from 'express';
import { DateTime } from 'luxon';

import { prisma } from '../prisma';

const FORTALEZA_TIME_ZONE = 'America/Fortaleza';

const ELIGIBLE_ORDER_STATUS = {
  CONFIRMED: 'CONFIRMED',
  IN_PRODUCTION: 'IN_PRODUCTION',
  READY: 'READY',
  DELIVERED: 'DELIVERED',
} as const;

type EligibleOrderStatus = (typeof ELIGIBLE_ORDER_STATUS)[keyof typeof ELIGIBLE_ORDER_STATUS];

const ELIGIBLE_ORDER_STATUSES = Object.values(ELIGIBLE_ORDER_STATUS);

export interface FortalezaRanges {
  monthStart: Date;
  nextMonthStart: Date;
  todayStart: Date;
  tomorrowStart: Date;
}

export interface DashboardOrder {
  date: Date;
  sellerName: string | null;
  status: string;
  totalCents: number;
  value: number;
}

export interface DashboardUser {
  id: string;
  name: string;
  role: string;
  commissionRateBasisPoints: number;
}

export interface DashboardSalesGoal {
  targetCents: number;
}

export interface DashboardDateRangeFilter {
  gte: Date;
  lt: Date;
}

export interface DashboardStatusFilter {
  in: EligibleOrderStatus[];
}

export interface DashboardOrderFilter {
  date: DashboardDateRangeFilter;
  deletedAt: null;
  sellerName: string;
  status: DashboardStatusFilter;
}

export interface DashboardSalesGoalFilter {
  referenceMonth: DashboardDateRangeFilter;
  sellerId: string;
}

export interface DashboardDependencies {
  findSalesGoal: (filter: DashboardSalesGoalFilter) => Promise<DashboardSalesGoal | null>;
  findUserById: (id: string) => Promise<DashboardUser | null>;
  listOrders: (filter?: DashboardOrderFilter) => Promise<DashboardOrder[]>;
}

export interface ConsultantDashboardUser {
  id: string;
  name: string;
  role: string;
}

export interface ConsultantDashboardSales {
  commissionCents: number;
  eligibleOrderCount: number;
  monthlyCents: number;
  ticketAverageCents: number;
  todayCents: number;
  newCustomersCount?: number;
  newCustomersTarget?: number;
}

export interface ConsultantDashboardGoal {
  monthlyTargetCents: number;
  progressPercent: number;
}

export interface ConsultantDashboardCampaign {
  name: string;
  multiplier: number;
  description: string;
  targetCategory?: string | null;
  targetBrand?: string | null;
}

export interface ConsultantDashboard {
  goal: ConsultantDashboardGoal | null;
  sales: ConsultantDashboardSales;
  user: ConsultantDashboardUser;
  campaigns?: ConsultantDashboardCampaign[];
}

export interface SellerOrdersSummary {
  goal: ConsultantDashboardGoal | null;
  sales: ConsultantDashboardSales;
}

export function fortalezaRanges(now: Date): FortalezaRanges {
  const fortalezaNow = DateTime.fromJSDate(now, { zone: FORTALEZA_TIME_ZONE });
  const todayStart = fortalezaNow.startOf('day');
  const monthStart = fortalezaNow.startOf('month');

  return {
    todayStart: todayStart.toUTC().toJSDate(),
    tomorrowStart: todayStart.plus({ days: 1 }).toUTC().toJSDate(),
    monthStart: monthStart.toUTC().toJSDate(),
    nextMonthStart: monthStart.plus({ months: 1 }).toUTC().toJSDate(),
  };
}

function isEligibleOrderStatus(status: string): status is EligibleOrderStatus {
  return ELIGIBLE_ORDER_STATUSES.includes(status as EligibleOrderStatus);
}

function orderTotalCents(order: DashboardOrder): number {
  if (order.totalCents === 0 && order.value !== 0) {
    return Math.round(order.value * 100);
  }

  return order.totalCents;
}

export function summarizeSellerOrders(
  orders: DashboardOrder[],
  commissionRateBasisPoints: number,
  now: Date,
  salesGoal: DashboardSalesGoal | null = null,
): SellerOrdersSummary {
  const ranges = fortalezaRanges(now);
  const eligibleOrders = orders.filter((order) => {
    const isInMonth = order.date >= ranges.monthStart && order.date < ranges.nextMonthStart;

    return isInMonth && isEligibleOrderStatus(order.status);
  });
  const monthlyCents = eligibleOrders.reduce((total, order) => total + orderTotalCents(order), 0);
  const todayCents = eligibleOrders
    .filter((order) => order.date >= ranges.todayStart && order.date < ranges.tomorrowStart)
    .reduce((total, order) => total + orderTotalCents(order), 0);
  const eligibleOrderCount = eligibleOrders.length;
  const ticketAverageCents = eligibleOrderCount === 0 ? 0 : Math.round(monthlyCents / eligibleOrderCount);
  const goal = salesGoal === null
    ? null
    : {
        monthlyTargetCents: salesGoal.targetCents,
        progressPercent: salesGoal.targetCents === 0 ? 0 : Math.round((monthlyCents / salesGoal.targetCents) * 100),
      };

  const newCustomersCount = 0; // Consultant specific new customers is hard to track right now without createdBy, just mock as 0 or company-wide? Actually we can pass it as 0. 

  return {
    sales: {
      monthlyCents,
      todayCents,
      ticketAverageCents,
      commissionCents: Math.round((monthlyCents * commissionRateBasisPoints) / 10000),
      eligibleOrderCount,
      newCustomersCount,
      newCustomersTarget: 10,
    },
    goal,
  };
}

const prismaDashboardDependencies: DashboardDependencies = {
  listOrders: async (filter) => prisma.order.findMany(filter === undefined ? undefined : { where: filter }),
  findUserById: async (id) => prisma.systemUser.findUnique({ where: { id } }),
  findSalesGoal: async (filter) => prisma.salesGoal.findFirst({ where: filter }),
};

function isConsultantId(consultantId: unknown): consultantId is string {
  return typeof consultantId === 'string' && consultantId.trim().length > 0;
}

export function createDashboardController(
  dependencies: DashboardDependencies,
  getNow: () => Date = () => new Date(),
) {
  return async (req: Request, res: Response): Promise<void> => {
    try {
      const consultantId = req.query.consultantId;

      if (consultantId === undefined) {
        const now = getNow();
        const ranges = fortalezaRanges(now);
        const fortalezaNow = DateTime.fromJSDate(now, { zone: FORTALEZA_TIME_ZONE });
        const weekStart = fortalezaNow.startOf('week').toUTC().toJSDate();
        const nextWeekStart = fortalezaNow.startOf('week').plus({ weeks: 1 }).toUTC().toJSDate();
        const allOrders = await dependencies.listOrders();
        const monthOrders = allOrders.filter(o => o.date >= ranges.monthStart && o.date < ranges.nextMonthStart && isEligibleOrderStatus(o.status));
        const weekOrders = allOrders.filter(o => o.date >= weekStart && o.date < nextWeekStart && isEligibleOrderStatus(o.status));
        const monthlyProgress = monthOrders.reduce((sum, o) => sum + orderTotalCents(o), 0);
        const weeklyProgress = weekOrders.reduce((sum, o) => sum + orderTotalCents(o), 0);

        const companyGoal = await prisma.salesGoal.findFirst({ where: { scope: 'COMPANY', referenceMonth: { gte: ranges.monthStart, lt: ranges.nextMonthStart } } });
        const monthlyTotal = companyGoal?.targetCents ?? 0;
        const weeklyTotal = Math.round(monthlyTotal / 4);
        const newCustomersCount = await prisma.customer.count({ where: { createdAt: { gte: ranges.monthStart, lt: ranges.nextMonthStart } } });
        const newCustomersTarget = 50; // Mock target for now

        const sellers = await prisma.systemUser.findMany({ where: { active: true, role: 'CONSULTANT' }, select: { id: true, name: true } });
        const ranking = sellers.map(seller => {
          const sellerSales = monthOrders.filter(o => o.sellerName === seller.name).reduce((sum, o) => sum + orderTotalCents(o), 0);
          return { name: seller.name, sales: sellerSales / 100, avatar: '\uD83D\uDC64' };
        }).sort((a, b) => b.sales - a.sales).slice(0, 10);

        const items = await prisma.orderItem.findMany({ where: { order: { date: { gte: ranges.monthStart, lt: ranges.nextMonthStart }, status: { in: [...ELIGIBLE_ORDER_STATUSES] }, deletedAt: null } }, select: { category: true, quantity: true } });
        const categoryMap = new Map<string, number>();
        for (const item of items) { categoryMap.set(item.category, (categoryMap.get(item.category) ?? 0) + item.quantity); }
        const productMix: Record<string, { current: number; target: number; label: string }> = {};
        for (const [category, count] of categoryMap) { productMix[category] = { current: count, target: 0, label: category }; }

        const campaigns = await prisma.campaign.findMany({ where: { active: true }, orderBy: { createdAt: 'desc' } });

        res.json({
          goals: {
            monthlyTotal: monthlyTotal / 100,
            monthlyProgress: monthlyProgress / 100,
            weeklyTotal: weeklyTotal / 100,
            weeklyProgress: weeklyProgress / 100,
            newCustomersCount,
            newCustomersTarget,
            ranking,
            productMix,
            campaigns: campaigns.map(c => ({ name: c.name, multiplier: c.multiplier, description: c.description ?? '', targetCategory: c.targetCategory, targetBrand: c.targetBrand })),
          },
          orders: allOrders,
        });
        return;
      }

      if (!isConsultantId(consultantId)) {
        res.status(400).json({ error: 'consultantId inválido' });
        return;
      }

      const user = await dependencies.findUserById(consultantId);

      if (user === null) {
        res.status(404).json({ error: 'Consultor não encontrado' });
        return;
      }

      const now = getNow();
      const ranges = fortalezaRanges(now);
      const [orders, salesGoal, campaigns] = await Promise.all([
        dependencies.listOrders({
          sellerName: user.name,
          status: { in: ELIGIBLE_ORDER_STATUSES },
          date: { gte: ranges.monthStart, lt: ranges.nextMonthStart },
          deletedAt: null,
        }),
        dependencies.findSalesGoal({
          sellerId: user.id,
          referenceMonth: { gte: ranges.monthStart, lt: ranges.nextMonthStart },
        }),
        prisma.campaign.findMany({ where: { active: true }, orderBy: { createdAt: 'desc' } })
      ]);
      const summary = summarizeSellerOrders(orders, user.commissionRateBasisPoints, now, salesGoal);
      const dashboard: ConsultantDashboard = {
        user: { id: user.id, name: user.name, role: user.role },
        sales: summary.sales,
        goal: summary.goal,
        campaigns: campaigns.map(c => ({
          name: c.name,
          multiplier: c.multiplier,
          description: c.description ?? '',
          targetCategory: c.targetCategory,
          targetBrand: c.targetBrand,
        })),
      };

      res.json(dashboard);
    } catch {
      res.status(500).json({ error: 'Erro ao gerar dados do dashboard' });
    }
  };
}

export const getDashboardData = createDashboardController(prismaDashboardDependencies);
