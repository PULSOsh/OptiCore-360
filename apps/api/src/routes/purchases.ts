import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, PurchaseOrderStatus, StockMovementType } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { applyLensStockMovement } from '../lib/stock';

const createItemSchema = z.object({
  lensId: z.string().uuid(),
  quantity: z.number().int().min(1),
  unitCost: z.number().min(0),
});

const createPurchaseOrderSchema = z.object({
  unitId: z.string().uuid(),
  supplierName: z.string().min(1),
  notes: z.string().optional(),
  items: z.array(createItemSchema).min(1),
});

const updateStatusSchema = z.object({
  status: z.nativeEnum(PurchaseOrderStatus),
});

export async function purchaseRoutes(app: FastifyInstance): Promise<void> {
  app.get('/purchase-orders', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const allowedUnitIds = user.memberships
      .filter((m) => hasPermission(user, m.unitId, 'purchase.view'))
      .map((m) => m.unitId);

    if (allowedUnitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const purchaseOrders = await prisma.purchaseOrder.findMany({
      where: { tenantId: user.tenantId, unitId: { in: allowedUnitIds } },
      include: { supplier: true, items: { include: { lens: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({ purchaseOrders });
  });

  app.post('/purchase-orders', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = createPurchaseOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const { unitId, supplierName, notes, items } = parsed.data;
    if (!hasPermission(user, unitId, 'purchase.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const supplier = await prisma.supplier.upsert({
      where: { tenantId_name: { tenantId: user.tenantId, name: supplierName } },
      create: { tenantId: user.tenantId, name: supplierName },
      update: {},
    });

    const purchaseOrder = await prisma.purchaseOrder.create({
      data: {
        tenantId: user.tenantId,
        unitId,
        supplierId: supplier.id,
        notes,
        items: {
          create: items.map((item) => ({
            lensId: item.lensId,
            quantity: item.quantity,
            unitCost: item.unitCost,
          })),
        },
      },
      include: { supplier: true, items: { include: { lens: true } } },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId,
      action: 'purchaseorder.created',
      entity: 'PurchaseOrder',
      entityId: purchaseOrder.id,
      metadata: { supplierId: supplier.id },
    });

    return reply.code(201).send({ purchaseOrder });
  });

  app.patch('/purchase-orders/:id/status', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }

    const purchaseOrder = await prisma.purchaseOrder.findFirst({
      where: { id, tenantId: user.tenantId },
      include: { items: true, supplier: true },
    });
    if (!purchaseOrder) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, purchaseOrder.unitId, 'purchase.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    if (purchaseOrder.status === PurchaseOrderStatus.RECEBIDO || purchaseOrder.status === PurchaseOrderStatus.CANCELADO) {
      return reply.code(409).send({ error: 'pedido_finalizado' });
    }

    const { status } = parsed.data;

    const updated = await prisma.$transaction(async (tx) => {
      if (status === PurchaseOrderStatus.RECEBIDO) {
        for (const item of purchaseOrder.items) {
          await applyLensStockMovement(tx, {
            tenantId: user.tenantId,
            unitId: purchaseOrder.unitId,
            lensId: item.lensId,
            type: StockMovementType.ENTRADA,
            quantity: item.quantity,
            reason: `Compra #${purchaseOrder.id.slice(0, 8)} - ${purchaseOrder.supplier.name}`,
            userId: user.id,
          });
        }
      }

      return tx.purchaseOrder.update({
        where: { id },
        data: {
          status,
          receivedAt: status === PurchaseOrderStatus.RECEBIDO ? new Date() : purchaseOrder.receivedAt,
        },
      });
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: purchaseOrder.unitId,
      action: 'purchaseorder.status_changed',
      entity: 'PurchaseOrder',
      entityId: id,
      metadata: { from: purchaseOrder.status, to: status },
    });

    return reply.send({ purchaseOrder: updated });
  });
}
