import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, StockMovementType } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { applyLensStockMovement, LOW_STOCK_THRESHOLD } from '../lib/stock';
import { createNotification } from '../lib/notifications';

const createMovementSchema = z.object({
  unitId: z.string().uuid(),
  type: z.nativeEnum(StockMovementType),
  quantity: z.number().int(),
  reason: z.string().optional(),
});

export async function stockRoutes(app: FastifyInstance): Promise<void> {
  app.get('/lenses/:id/stock', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const lens = await prisma.lens.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!lens) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }

    const allowedUnitIds = user.memberships
      .filter((m) => hasPermission(user, m.unitId, 'stock.view'))
      .map((m) => m.unitId);
    if (allowedUnitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const stocks = await prisma.lensStock.findMany({
      where: { lensId: id, tenantId: user.tenantId, unitId: { in: allowedUnitIds } },
      include: { unit: { select: { id: true, name: true } } },
    });

    const movements = await prisma.stockMovement.findMany({
      where: { lensId: id, tenantId: user.tenantId, unitId: { in: allowedUnitIds } },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: { unit: { select: { id: true, name: true } } },
    });

    return reply.send({ stocks, movements });
  });

  app.post('/lenses/:id/stock/movements', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = createMovementSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const lens = await prisma.lens.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!lens) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }

    const { unitId, type, quantity, reason } = parsed.data;
    if (!hasPermission(user, unitId, 'stock.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    if (quantity <= 0) {
      return reply.code(400).send({ error: 'quantidade_invalida' });
    }

    const stock = await prisma.$transaction(async (tx) => {
      await applyLensStockMovement(tx, {
        tenantId: user.tenantId,
        unitId,
        lensId: id,
        type,
        quantity,
        reason,
        userId: user.id,
      });
      return tx.lensStock.findUniqueOrThrow({ where: { unitId_lensId: { unitId, lensId: id } } });
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId,
      action: 'stock.movement_registered',
      entity: 'Lens',
      entityId: id,
      metadata: { type, quantity, reason },
    });

    if (type === StockMovementType.SAIDA && stock.quantity <= LOW_STOCK_THRESHOLD) {
      await createNotification({
        tenantId: user.tenantId,
        unitId,
        type: 'ESTOQUE_BAIXO',
        title: 'Estoque baixo',
        message: `${lens.manufacturer} ${lens.line} está com apenas ${stock.quantity} unidade(s) em estoque.`,
        link: '/dashboard/lentes',
      });
    }

    return reply.code(201).send({ stock });
  });
}
