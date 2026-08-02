import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, SaleStatus } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { computeSaleTotals } from '../lib/sale-totals';

const upsertGoalSchema = z.object({
  unitId: z.string().uuid(),
  year: z.number().int().min(2020).max(2100),
  month: z.number().int().min(1).max(12),
  targetAmount: z.number().min(0),
  notes: z.string().optional(),
});

export async function goalRoutes(app: FastifyInstance): Promise<void> {
  app.get('/sales-goals', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = user.memberships.filter((m) => hasPermission(user, m.unitId, 'goal.view')).map((m) => m.unitId);
    if (unitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const query = request.query as { year?: string; month?: string };
    const now = new Date();
    const year = query.year ? Number(query.year) : now.getFullYear();
    const month = query.month ? Number(query.month) : now.getMonth() + 1;

    const [goals, sales] = await Promise.all([
      prisma.salesGoal.findMany({
        where: { tenantId: user.tenantId, unitId: { in: unitIds }, year, month },
        include: { unit: { select: { id: true, name: true } } },
      }),
      prisma.sale.findMany({
        where: {
          tenantId: user.tenantId,
          unitId: { in: unitIds },
          status: { not: SaleStatus.CANCELADA },
          createdAt: { gte: new Date(year, month - 1, 1), lt: new Date(year, month, 1) },
        },
        include: { items: true, payments: true },
      }),
    ]);

    const achievedByUnit = new Map<string, number>();
    for (const sale of sales) {
      const total = computeSaleTotals(sale).total;
      achievedByUnit.set(sale.unitId, (achievedByUnit.get(sale.unitId) ?? 0) + total);
    }

    const result = unitIds.map((unitId) => {
      const goal = goals.find((g) => g.unitId === unitId);
      return {
        unitId,
        unitName: goal?.unit.name ?? user.memberships.find((m) => m.unitId === unitId)?.unit.name ?? '',
        year,
        month,
        targetAmount: goal ? Number(goal.targetAmount) : 0,
        achievedAmount: achievedByUnit.get(unitId) ?? 0,
        hasGoal: Boolean(goal),
      };
    });

    return reply.send({ goals: result });
  });

  app.post('/sales-goals', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = upsertGoalSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const { unitId, year, month, targetAmount, notes } = parsed.data;
    if (!hasPermission(user, unitId, 'goal.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const goal = await prisma.salesGoal.upsert({
      where: { unitId_year_month: { unitId, year, month } },
      create: { tenantId: user.tenantId, unitId, year, month, targetAmount, notes },
      update: { targetAmount, notes },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId,
      action: 'salesgoal.upserted',
      entity: 'SalesGoal',
      entityId: goal.id,
      metadata: { year, month, targetAmount },
    });

    return reply.code(201).send({ goal });
  });
}
