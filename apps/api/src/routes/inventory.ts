import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  prisma,
  FrameStatus,
  InventoryCountStatus,
  InventoryItemType,
  StockMovementType,
} from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { applyLensStockMovement } from '../lib/stock';

const startCountSchema = z.object({
  unitId: z.string().uuid(),
  notes: z.string().optional(),
});

const scanSchema = z.object({ code: z.string().min(1) });

const updateItemSchema = z.object({ countedQuantity: z.number().int().min(0) });

const approveSchema = z.object({ notes: z.string().optional() });

export async function inventoryRoutes(app: FastifyInstance): Promise<void> {
  app.get('/inventory-counts', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = user.memberships
      .filter((m) => hasPermission(user, m.unitId, 'inventory.manage'))
      .map((m) => m.unitId);
    if (unitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const inventoryCounts = await prisma.inventoryCount.findMany({
      where: { tenantId: user.tenantId, unitId: { in: unitIds } },
      include: {
        unit: { select: { name: true } },
        startedBy: { select: { name: true } },
        approvedBy: { select: { name: true } },
        _count: { select: { items: true } },
      },
      orderBy: { startedAt: 'desc' },
      take: 50,
    });

    return reply.send({ inventoryCounts });
  });

  app.post('/inventory-counts', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = startCountSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }
    const { unitId, notes } = parsed.data;
    if (!hasPermission(user, unitId, 'inventory.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const existing = await prisma.inventoryCount.findFirst({
      where: { tenantId: user.tenantId, unitId, status: InventoryCountStatus.EM_ANDAMENTO },
    });
    if (existing) {
      return reply.code(409).send({ error: 'contagem_ja_em_andamento', inventoryCountId: existing.id });
    }

    const [frames, lensStocks] = await Promise.all([
      prisma.frame.findMany({ where: { tenantId: user.tenantId, unitId, status: FrameStatus.DISPONIVEL } }),
      prisma.lensStock.findMany({ where: { tenantId: user.tenantId, unitId } }),
    ]);

    const inventoryCount = await prisma.$transaction(async (tx) => {
      const created = await tx.inventoryCount.create({
        data: { tenantId: user.tenantId, unitId, startedByUserId: user.id, notes },
      });

      if (frames.length > 0) {
        await tx.inventoryCountItem.createMany({
          data: frames.map((f) => ({
            inventoryCountId: created.id,
            itemType: InventoryItemType.FRAME,
            frameId: f.id,
            expectedQuantity: 1,
          })),
        });
      }
      if (lensStocks.length > 0) {
        await tx.inventoryCountItem.createMany({
          data: lensStocks.map((s) => ({
            inventoryCountId: created.id,
            itemType: InventoryItemType.LENS,
            lensId: s.lensId,
            expectedQuantity: s.quantity,
          })),
        });
      }

      return tx.inventoryCount.findUniqueOrThrow({
        where: { id: created.id },
        include: { items: { include: { frame: true, lens: true } } },
      });
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId,
      action: 'inventory.started',
      entity: 'InventoryCount',
      entityId: inventoryCount.id,
      metadata: { frameCount: frames.length, lensCount: lensStocks.length },
    });

    return reply.code(201).send({ inventoryCount });
  });

  app.get('/inventory-counts/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const inventoryCount = await prisma.inventoryCount.findFirst({
      where: { id, tenantId: user.tenantId },
      include: {
        items: { include: { frame: true, lens: true }, orderBy: { id: 'asc' } },
        startedBy: { select: { name: true } },
        approvedBy: { select: { name: true } },
        unit: { select: { name: true } },
      },
    });
    if (!inventoryCount) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, inventoryCount.unitId, 'inventory.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    return reply.send({ inventoryCount });
  });

  app.post('/inventory-counts/:id/scan', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = scanSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }

    const count = await prisma.inventoryCount.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!count) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, count.unitId, 'inventory.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    if (count.status !== InventoryCountStatus.EM_ANDAMENTO) {
      return reply.code(409).send({ error: 'contagem_finalizada' });
    }

    const frame = await prisma.frame.findFirst({
      where: { tenantId: user.tenantId, unitId: count.unitId, code: parsed.data.code },
    });
    if (!frame) {
      return reply.code(404).send({ error: 'item_nao_encontrado' });
    }

    const existingItem = await prisma.inventoryCountItem.findFirst({
      where: { inventoryCountId: id, frameId: frame.id },
    });

    const item = existingItem
      ? await prisma.inventoryCountItem.update({
          where: { id: existingItem.id },
          data: {
            countedQuantity: (existingItem.countedQuantity ?? 0) + 1,
            divergence: (existingItem.countedQuantity ?? 0) + 1 - existingItem.expectedQuantity,
            scannedAt: new Date(),
            scannedByUserId: user.id,
          },
          include: { frame: true },
        })
      : await prisma.inventoryCountItem.create({
          data: {
            inventoryCountId: id,
            itemType: InventoryItemType.FRAME,
            frameId: frame.id,
            expectedQuantity: 0,
            countedQuantity: 1,
            divergence: 1,
            scannedAt: new Date(),
            scannedByUserId: user.id,
          },
          include: { frame: true },
        });

    return reply.send({ item });
  });

  app.patch('/inventory-counts/:id/items/:itemId', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id, itemId } = request.params as { id: string; itemId: string };
    const parsed = updateItemSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }

    const count = await prisma.inventoryCount.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!count) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, count.unitId, 'inventory.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    if (count.status !== InventoryCountStatus.EM_ANDAMENTO) {
      return reply.code(409).send({ error: 'contagem_finalizada' });
    }

    const item = await prisma.inventoryCountItem.findFirst({ where: { id: itemId, inventoryCountId: id } });
    if (!item) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }

    const { countedQuantity } = parsed.data;
    const updated = await prisma.inventoryCountItem.update({
      where: { id: itemId },
      data: {
        countedQuantity,
        divergence: countedQuantity - item.expectedQuantity,
        scannedAt: new Date(),
        scannedByUserId: user.id,
      },
      include: { frame: true, lens: true },
    });

    return reply.send({ item: updated });
  });

  app.patch('/inventory-counts/:id/finish', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const count = await prisma.inventoryCount.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!count) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, count.unitId, 'inventory.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    if (count.status !== InventoryCountStatus.EM_ANDAMENTO) {
      return reply.code(409).send({ error: 'contagem_ja_finalizada' });
    }

    const updated = await prisma.inventoryCount.update({
      where: { id },
      data: { status: InventoryCountStatus.CONCLUIDA, finishedAt: new Date() },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: count.unitId,
      action: 'inventory.finished',
      entity: 'InventoryCount',
      entityId: id,
    });

    return reply.send({ inventoryCount: updated });
  });

  app.patch('/inventory-counts/:id/approve', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = approveSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }

    const count = await prisma.inventoryCount.findFirst({
      where: { id, tenantId: user.tenantId },
      include: { items: true },
    });
    if (!count) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, count.unitId, 'inventory.approve')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    if (count.status !== InventoryCountStatus.CONCLUIDA) {
      return reply.code(409).send({ error: 'contagem_nao_finalizada' });
    }

    await prisma.$transaction(async (tx) => {
      for (const item of count.items) {
        if (item.itemType !== InventoryItemType.LENS || !item.lensId || !item.divergence) {
          continue;
        }
        if (item.divergence > 0) {
          await applyLensStockMovement(tx, {
            tenantId: user.tenantId,
            unitId: count.unitId,
            lensId: item.lensId,
            type: StockMovementType.AJUSTE,
            quantity: item.divergence,
            reason: `Ajuste de inventário #${count.id.slice(0, 8)} — sobra`,
            userId: user.id,
          });
        } else {
          await applyLensStockMovement(tx, {
            tenantId: user.tenantId,
            unitId: count.unitId,
            lensId: item.lensId,
            type: StockMovementType.SAIDA,
            quantity: Math.abs(item.divergence),
            reason: `Ajuste de inventário #${count.id.slice(0, 8)} — falta`,
            userId: user.id,
          });
        }
      }

      await tx.inventoryCount.update({
        where: { id },
        data: { approvedByUserId: user.id, approvedAt: new Date(), notes: parsed.data.notes ?? count.notes },
      });
    });

    const inventoryCount = await prisma.inventoryCount.findUniqueOrThrow({
      where: { id },
      include: { items: { include: { frame: true, lens: true } } },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: count.unitId,
      action: 'inventory.approved',
      entity: 'InventoryCount',
      entityId: id,
    });

    return reply.send({ inventoryCount });
  });
}
