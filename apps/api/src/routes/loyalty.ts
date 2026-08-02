import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, LoyaltyTransactionType } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';

const redeemSchema = z.object({
  points: z.number().int().min(1),
  reason: z.string().optional(),
});

export async function loyaltyRoutes(app: FastifyInstance): Promise<void> {
  app.get('/customers/:customerId/loyalty', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { customerId } = request.params as { customerId: string };

    const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'loyalty.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const account = await prisma.loyaltyAccount.findUnique({
      where: { customerId },
      include: { transactions: { orderBy: { createdAt: 'desc' }, take: 20 } },
    });

    return reply.send({
      pointsBalance: account?.pointsBalance ?? 0,
      transactions: account?.transactions ?? [],
    });
  });

  app.post('/customers/:customerId/loyalty/redeem', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { customerId } = request.params as { customerId: string };
    const parsed = redeemSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'loyalty.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const account = await prisma.loyaltyAccount.findUnique({ where: { customerId } });
    if (!account || account.pointsBalance < parsed.data.points) {
      return reply.code(409).send({ error: 'saldo_insuficiente' });
    }

    const { points, reason } = parsed.data;

    const updated = await prisma.$transaction(async (tx) => {
      await tx.loyaltyTransaction.create({
        data: {
          tenantId: user.tenantId,
          loyaltyAccountId: account.id,
          type: LoyaltyTransactionType.RESGATE,
          points: -points,
          reason,
        },
      });

      return tx.loyaltyAccount.update({
        where: { id: account.id },
        data: { pointsBalance: { decrement: points } },
      });
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: customer.unitId,
      action: 'loyalty.redeemed',
      entity: 'LoyaltyAccount',
      entityId: account.id,
      metadata: { points, reason },
    });

    return reply.send({ pointsBalance: updated.pointsBalance });
  });
}
