import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, SaleStatus, PaymentMethod, InstallmentStatus } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { getCrediarioExposure } from '../lib/credit';
import { computeSaleTotals, toNumber } from '../lib/sale-totals';

const updateCreditSchema = z.object({
  creditLimit: z.number().min(0).nullable().optional(),
  creditBlocked: z.boolean().optional(),
});

function computeRisk(params: { creditBlocked: boolean; creditLimit: number | null; exposure: number; hasOverdue: boolean }): string {
  if (params.creditBlocked) return 'BLOQUEADO';
  if (params.hasOverdue) return 'INADIMPLENTE';
  if (params.creditLimit != null && params.exposure >= params.creditLimit) return 'LIMITE_ATINGIDO';
  if (params.exposure > 0) return 'EM_USO';
  return 'SEM_USO';
}

function saleHasOverdue(sale: { dueDate: Date | null; installments: { status: InstallmentStatus; dueDate: Date }[] }, now: Date): boolean {
  if (sale.installments.length > 0) {
    return sale.installments.some((i) => i.status === InstallmentStatus.PENDENTE && i.dueDate < now);
  }
  return !!sale.dueDate && sale.dueDate < now;
}

export async function creditRoutes(app: FastifyInstance): Promise<void> {
  app.get('/crediario/customers', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = user.memberships.filter((m) => hasPermission(user, m.unitId, 'financial.view')).map((m) => m.unitId);
    if (unitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const customers = await prisma.customer.findMany({
      where: {
        tenantId: user.tenantId,
        unitId: { in: unitIds },
        OR: [{ creditLimit: { not: null } }, { sales: { some: { payments: { some: { method: PaymentMethod.CREDIARIO } } } } }],
      },
    });

    const now = new Date();
    const results = await Promise.all(
      customers.map(async (customer) => {
        const exposure = await getCrediarioExposure(prisma, user.tenantId, customer.id);
        const crediarioSales = await prisma.sale.findMany({
          where: {
            tenantId: user.tenantId,
            customerId: customer.id,
            status: { not: SaleStatus.CANCELADA },
            payments: { some: { method: PaymentMethod.CREDIARIO } },
          },
          include: { items: true, payments: true, installments: true },
        });
        const hasOverdue = crediarioSales.some((s) => computeSaleTotals(s).balance > 0 && saleHasOverdue(s, now));
        const creditLimit = customer.creditLimit != null ? Number(customer.creditLimit) : null;
        return {
          id: customer.id,
          name: customer.name,
          creditLimit,
          creditBlocked: customer.creditBlocked,
          exposure,
          risk: computeRisk({ creditBlocked: customer.creditBlocked, creditLimit, exposure, hasOverdue }),
        };
      }),
    );

    return reply.send({ customers: results });
  });

  app.get('/customers/:id/credit', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const customer = await prisma.customer.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'financial.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const sales = await prisma.sale.findMany({
      where: {
        tenantId: user.tenantId,
        customerId: id,
        status: { not: SaleStatus.CANCELADA },
        payments: { some: { method: PaymentMethod.CREDIARIO } },
      },
      include: { items: true, payments: true, installments: { orderBy: { number: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });

    const now = new Date();
    const openSales = sales
      .map((s) => ({ ...s, ...computeSaleTotals(s) }))
      .filter((s) => s.balance > 0)
      .map((s) => ({
        id: s.id,
        total: s.total,
        balance: s.balance,
        dueDate: s.dueDate,
        overdue: saleHasOverdue(s, now),
        installments: s.installments.map((i) => ({
          id: i.id,
          number: i.number,
          amount: toNumber(i.amount),
          dueDate: i.dueDate,
          status: i.status,
          overdue: i.status === InstallmentStatus.PENDENTE && i.dueDate < now,
        })),
      }));

    const exposure = await getCrediarioExposure(prisma, user.tenantId, id);
    const creditLimit = customer.creditLimit != null ? Number(customer.creditLimit) : null;
    const hasOverdue = openSales.some((s) => s.overdue);

    return reply.send({
      creditLimit,
      creditBlocked: customer.creditBlocked,
      exposure,
      available: creditLimit != null ? creditLimit - exposure : null,
      risk: computeRisk({ creditBlocked: customer.creditBlocked, creditLimit, exposure, hasOverdue }),
      openSales,
    });
  });

  app.patch('/customers/:id/credit', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateCreditSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const customer = await prisma.customer.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'financial.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const updated = await prisma.customer.update({
      where: { id },
      data: parsed.data,
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: customer.unitId,
      action: 'customer.credit_updated',
      entity: 'Customer',
      entityId: id,
      metadata: parsed.data,
    });

    return reply.send({
      creditLimit: updated.creditLimit != null ? Number(updated.creditLimit) : null,
      creditBlocked: updated.creditBlocked,
    });
  });
}
