import type { Prisma, StockMovementType } from '@opticore/database';

type TxClient = Prisma.TransactionClient;

export async function applyLensStockMovement(
  tx: TxClient,
  params: {
    tenantId: string;
    unitId: string;
    lensId: string;
    type: StockMovementType;
    quantity: number;
    reason?: string;
    userId?: string;
  },
): Promise<void> {
  const { tenantId, unitId, lensId, type, quantity, reason, userId } = params;
  const delta = type === 'SAIDA' ? -quantity : quantity;

  const existing = await tx.lensStock.findUnique({ where: { unitId_lensId: { unitId, lensId } } });
  const nextQuantity = Math.max(0, (existing?.quantity ?? 0) + delta);

  await tx.stockMovement.create({
    data: { tenantId, unitId, lensId, type, quantity, reason, userId },
  });

  await tx.lensStock.upsert({
    where: { unitId_lensId: { unitId, lensId } },
    create: { tenantId, unitId, lensId, quantity: nextQuantity },
    update: { quantity: nextQuantity },
  });
}
