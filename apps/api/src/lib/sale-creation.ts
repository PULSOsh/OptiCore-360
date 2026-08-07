import { prisma, SaleStatus, SaleType, PaymentMethod, StockMovementType, type Prisma } from '@opticore/database';
import { applyLensStockMovement, LOW_STOCK_THRESHOLD } from './stock';
import { computeItemsTotal, sumRealPayments } from './sale-totals';
import { awardLoyaltyPointsForSale } from './loyalty';
import { applyCoupon, CouponError } from './coupons';
import { assertCreditAvailable, CreditError } from './credit';

export { CouponError, CreditError };

export interface DirectSaleItemInput {
  description: string;
  frameId?: string;
  lensId?: string;
  quantity: number;
  unitPrice: number;
  discount: number;
}

export interface DirectSalePaymentInput {
  method: PaymentMethod;
  amount: number;
  installments: number;
  notes?: string;
}

export interface CreateDirectSaleParams {
  tenantId: string;
  unitId: string;
  customerId: string;
  soldByUserId?: string;
  type?: SaleType;
  items: DirectSaleItemInput[];
  payments: DirectSalePaymentInput[];
  couponCode?: string;
  dueDate?: Date;
}

export async function createDirectSale(params: CreateDirectSaleParams): Promise<{
  sale: Prisma.SaleGetPayload<{ include: { items: true; payments: true } }>;
  lowStockLensIds: string[];
}> {
  const {
    tenantId,
    unitId,
    customerId,
    soldByUserId,
    type = SaleType.VENDA,
    items,
    payments,
    couponCode,
    dueDate,
  } = params;

  const total = computeItemsTotal(items);
  const realPaidTotal = sumRealPayments(payments);
  const crediarioAmount = payments
    .filter((p) => p.method === PaymentMethod.CREDIARIO)
    .reduce((sum, p) => sum + p.amount, 0);

  const { created, lowStockLensIds } = await prisma.$transaction(async (tx) => {
    let couponId: string | undefined;
    let couponDiscount = 0;
    if (couponCode) {
      const applied = await applyCoupon(tx, { tenantId, unitId, code: couponCode, subtotal: total });
      couponId = applied.couponId;
      couponDiscount = applied.discount;
    }
    const discountedTotal = total - couponDiscount;
    const status =
      realPaidTotal <= 0 ? SaleStatus.ABERTA : realPaidTotal >= discountedTotal ? SaleStatus.PAGA : SaleStatus.PARCIAL;

    if (crediarioAmount > 0) {
      await assertCreditAvailable(tx, tenantId, customerId, crediarioAmount);
    }

    const created = await tx.sale.create({
      data: {
        tenantId,
        unitId,
        customerId,
        soldByUserId,
        couponId,
        couponDiscount,
        dueDate,
        status,
        type,
        items: {
          create: items.map((item) => ({
            description: item.description,
            frameId: item.frameId,
            lensId: item.lensId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discount: item.discount,
          })),
        },
        payments: {
          create: payments.map((p) => ({
            method: p.method,
            amount: p.amount,
            installments: p.installments,
            notes: p.notes,
          })),
        },
      },
      include: { items: true, payments: true },
    });

    const lowStockLensIds: string[] = [];
    for (const item of created.items) {
      if (item.lensId) {
        const { nextQuantity } = await applyLensStockMovement(tx, {
          tenantId,
          unitId,
          lensId: item.lensId,
          type: StockMovementType.SAIDA,
          quantity: item.quantity,
          reason: `Venda #${created.id.slice(0, 8)}`,
          userId: soldByUserId,
        });
        if (nextQuantity <= LOW_STOCK_THRESHOLD) {
          lowStockLensIds.push(item.lensId);
        }
      }
    }

    await awardLoyaltyPointsForSale(tx, {
      tenantId,
      customerId,
      saleId: created.id,
      saleTotal: discountedTotal,
    });

    return { created, lowStockLensIds };
  });

  return { sale: created, lowStockLensIds };
}
