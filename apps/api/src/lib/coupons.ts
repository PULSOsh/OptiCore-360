import type { Prisma } from '@opticore/database';
import { CouponDiscountType } from '@opticore/database';

type TxClient = Prisma.TransactionClient;

export class CouponError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

export async function applyCoupon(
  tx: TxClient,
  params: { tenantId: string; unitId: string; code: string; subtotal: number },
): Promise<{ couponId: string; discount: number }> {
  const code = params.code.trim().toUpperCase();
  const coupon = await tx.coupon.findUnique({ where: { tenantId_code: { tenantId: params.tenantId, code } } });
  if (!coupon || coupon.unitId !== params.unitId || !coupon.isActive) {
    throw new CouponError('cupom_invalido');
  }

  const now = new Date();
  if (coupon.validFrom && coupon.validFrom > now) {
    throw new CouponError('cupom_ainda_nao_valido');
  }
  if (coupon.validUntil && coupon.validUntil < now) {
    throw new CouponError('cupom_expirado');
  }
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    throw new CouponError('cupom_esgotado');
  }

  const discount =
    coupon.discountType === CouponDiscountType.PERCENTUAL
      ? Math.min(params.subtotal, (params.subtotal * Number(coupon.discountValue)) / 100)
      : Math.min(params.subtotal, Number(coupon.discountValue));

  await tx.coupon.update({ where: { id: coupon.id }, data: { usedCount: { increment: 1 } } });

  return { couponId: coupon.id, discount };
}
