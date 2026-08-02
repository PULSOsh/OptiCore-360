import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, SaleStatus } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { computeSaleTotals, toNumber } from '../lib/sale-totals';

const upsertRuleSchema = z.object({
  roleId: z.string().uuid(),
  percentage: z.number().min(0).max(100),
});

function anyUnitHasPermission(user: NonNullable<Parameters<typeof hasPermission>[0]>, code: string): boolean {
  return user.memberships.some((m) => hasPermission(user, m.unitId, code));
}

export async function commissionRoutes(app: FastifyInstance): Promise<void> {
  app.get('/commission-rules', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    if (!anyUnitHasPermission(user, 'commission.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const [roles, rules] = await Promise.all([
      prisma.role.findMany({ where: { tenantId: user.tenantId }, orderBy: { name: 'asc' } }),
      prisma.commissionRule.findMany({ where: { tenantId: user.tenantId } }),
    ]);

    const result = roles.map((role) => ({
      roleId: role.id,
      roleName: role.name,
      percentage: rules.find((r) => r.roleId === role.id)?.percentage ?? null,
    }));

    return reply.send({ rules: result });
  });

  app.put('/commission-rules', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    if (!anyUnitHasPermission(user, 'commission.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    const parsed = upsertRuleSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const { roleId, percentage } = parsed.data;
    const role = await prisma.role.findFirst({ where: { id: roleId, tenantId: user.tenantId } });
    if (!role) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }

    const rule = await prisma.commissionRule.upsert({
      where: { roleId },
      create: { tenantId: user.tenantId, roleId, percentage },
      update: { percentage },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      action: 'commissionrule.upserted',
      entity: 'CommissionRule',
      entityId: rule.id,
      metadata: { roleId, percentage },
    });

    return reply.code(201).send({ rule });
  });

  app.get('/commissions', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    if (!anyUnitHasPermission(user, 'commission.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const canViewAll = anyUnitHasPermission(user, 'commission.manage');
    const unitIds = user.memberships.filter((m) => hasPermission(user, m.unitId, 'commission.view')).map((m) => m.unitId);

    const query = request.query as { year?: string; month?: string };
    const now = new Date();
    const year = query.year ? Number(query.year) : now.getFullYear();
    const month = query.month ? Number(query.month) : now.getMonth() + 1;

    const sales = await prisma.sale.findMany({
      where: {
        tenantId: user.tenantId,
        unitId: { in: unitIds },
        status: { not: SaleStatus.CANCELADA },
        soldByUserId: canViewAll ? { not: null } : user.id,
        createdAt: { gte: new Date(year, month - 1, 1), lt: new Date(year, month, 1) },
      },
      include: {
        items: true,
        payments: true,
        soldBy: {
          include: { memberships: { include: { role: true } } },
        },
      },
    });

    const rules = await prisma.commissionRule.findMany({ where: { tenantId: user.tenantId } });

    const bySeller = new Map<string, { userId: string; userName: string; salesTotal: number; commission: number }>();

    for (const sale of sales) {
      if (!sale.soldBy) continue;
      const total = computeSaleTotals(sale).total;
      const role = sale.soldBy.memberships.find((m) => m.unitId === sale.unitId)?.role;
      const percentage = role ? toNumber(rules.find((r) => r.roleId === role.id)?.percentage ?? 0) : 0;
      const commission = (total * percentage) / 100;

      const existing = bySeller.get(sale.soldByUserId!) ?? {
        userId: sale.soldByUserId!,
        userName: sale.soldBy.name,
        salesTotal: 0,
        commission: 0,
      };
      existing.salesTotal += total;
      existing.commission += commission;
      bySeller.set(sale.soldByUserId!, existing);
    }

    return reply.send({ commissions: Array.from(bySeller.values()) });
  });
}
