import type { Prisma } from '@opticore/database';
import { LoyaltyTransactionType } from '@opticore/database';

type TxClient = Prisma.TransactionClient;

const POINTS_PER_CURRENCY_UNIT = 1;

export async function awardLoyaltyPointsForSale(
  tx: TxClient,
  params: { tenantId: string; customerId: string; saleId: string; saleTotal: number },
): Promise<void> {
  const points = Math.floor(params.saleTotal * POINTS_PER_CURRENCY_UNIT);
  if (points <= 0) return;

  const account = await tx.loyaltyAccount.upsert({
    where: { customerId: params.customerId },
    create: { tenantId: params.tenantId, customerId: params.customerId, pointsBalance: points },
    update: { pointsBalance: { increment: points } },
  });

  await tx.loyaltyTransaction.create({
    data: {
      tenantId: params.tenantId,
      loyaltyAccountId: account.id,
      type: LoyaltyTransactionType.GANHO,
      points,
      reason: `Compra #${params.saleId.slice(0, 8)}`,
      saleId: params.saleId,
    },
  });
}

export async function reverseLoyaltyPointsForSale(
  tx: TxClient,
  params: { tenantId: string; saleId: string },
): Promise<void> {
  const earned = await tx.loyaltyTransaction.findMany({
    where: { saleId: params.saleId, type: LoyaltyTransactionType.GANHO },
  });
  const totalEarned = earned.reduce((sum, t) => sum + t.points, 0);
  if (totalEarned <= 0) return;

  const transaction = earned[0];
  const account = await tx.loyaltyAccount.findUnique({ where: { id: transaction.loyaltyAccountId } });
  if (!account) return;

  const pointsToRemove = Math.min(totalEarned, account.pointsBalance);

  await tx.loyaltyAccount.update({
    where: { id: account.id },
    data: { pointsBalance: { decrement: pointsToRemove } },
  });

  await tx.loyaltyTransaction.create({
    data: {
      tenantId: params.tenantId,
      loyaltyAccountId: account.id,
      type: LoyaltyTransactionType.AJUSTE,
      points: -pointsToRemove,
      reason: `Estorno da venda #${params.saleId.slice(0, 8)} (cancelada)`,
      saleId: params.saleId,
    },
  });
}
