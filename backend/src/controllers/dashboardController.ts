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
}

export interface ConsultantDashboardGoal {
  monthlyTargetCents: number;
  progressPercent: number;
}

export interface ConsultantDashboard {
  goal: ConsultantDashboardGoal | null;
  sales: ConsultantDashboardSales;
  user: ConsultantDashboardUser;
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

  return {
    sales: {
      monthlyCents,
      todayCents,
      ticketAverageCents,
      commissionCents: Math.round((monthlyCents * commissionRateBasisPoints) / 10000),
      eligibleOrderCount,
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
        const orders = await dependencies.listOrders();
        const totalRevenue = orders.reduce((sum, order) => sum + order.value, 0);
        const data = {
          goals: {
            monthlyTotal: 50000,
            monthlyProgress: totalRevenue,
            weeklyTotal: 12000,
            weeklyProgress: totalRevenue * 0.25,
            ranking: [
              { name: 'Sofia Silva (Você)', sales: totalRevenue, avatar: '👩‍💼' },
              { name: 'Carlos Mendes', sales: totalRevenue * 0.8, avatar: '👨‍💼' },
              { name: 'Ana Júlia', sales: totalRevenue * 0.5, avatar: '👩‍🔬' },
            ],
            productMix: {
              multifocais: { current: 15, target: 20, label: 'Multifocais Freeform' },
              antirreflexo: { current: 42, target: 50, label: 'Tratamento Antirreflexo Premium' },
              fotossensiveis: { current: 8, target: 15, label: 'Lentes Fotossensíveis' },
            },
            campaigns: [
              { name: 'Semana Varilux', multiplier: 1.5, description: 'Bônus de 50% na comissão para vendas de lentes Varilux X Series.' },
              { name: 'Combo Armação + Lente Solar', multiplier: 1.2, description: 'Venda o segundo par solar com desconto e ganhe multiplicador de 1.2x.' },
            ],
          },
          orders,
        };

        res.json(data);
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
      const [orders, salesGoal] = await Promise.all([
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
      ]);
      const summary = summarizeSellerOrders(orders, user.commissionRateBasisPoints, now, salesGoal);
      const dashboard: ConsultantDashboard = {
        user: { id: user.id, name: user.name, role: user.role },
        sales: summary.sales,
        goal: summary.goal,
      };

      res.json(dashboard);
    } catch {
      res.status(500).json({ error: 'Erro ao gerar dados do dashboard' });
    }
  };
}

export const getDashboardData = createDashboardController(prismaDashboardDependencies);
