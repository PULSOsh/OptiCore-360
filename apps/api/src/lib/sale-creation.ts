import { prisma, SaleStatus, SaleType, PaymentMethod, StockMovementType, type Prisma } from '@opticore/database';
import { applyLensStockMovement, LOW_STOCK_THRESHOLD } from './stock';
import { computeItemsTotal, sumRealPayments } from './sale-totals';
import { awardLoyaltyPointsForSale } from './loyalty';
import { applyCoupon, CouponError } from './coupons';
import { assertCreditAvailable, CreditError } from './credit';
import { buildInstallmentPlan } from './installments';

export { CouponError, CreditError };

const DEFAULT_INSTALLMENT_DAYS = 30;

export interface MeasurementSnapshotInput {
  dnpOd?: number;
  dnpOe?: number;
  dnpBinocular?: number;
  alturaOd?: number;
  alturaOe?: number;
  aro?: number;
  ponte?: number;
  diagonalMaior?: number;
  distanciaVertice?: number;
  anguloPantoscopico?: number;
  notes?: string;
}

export interface DirectSaleItemInput {
  description: string;
  frameId?: string;
  lensId?: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  measurement?: MeasurementSnapshotInput;
}

export interface DirectSalePaymentInput {
  method: PaymentMethod;
  amount: number;
  installments: number;
  notes?: string;
  /** Vencimento da 1a parcela (so relevante quando method = CREDIARIO). Se omitido, usa 30 dias a partir de agora. */
  firstInstallmentDueDate?: Date;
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
  sale: Prisma.SaleGetPayload<{ include: { items: { include: { measurement: true } }; payments: true } }>;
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

    const saleRow = await tx.sale.create({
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
      },
    });
    const createdItems = [];
    for (const item of items) {
      const { measurement, ...saleItemData } = item;
      const createdItem = await tx.saleItem.create({
        data: {
          saleId: saleRow.id,
          ...saleItemData,
          ...(measurement
            ? {
                measurement: {
                  create: {
                    tenantId,
                    customerId,
                    ...measurement,
                    frameId: item.frameId,
                  },
                },
              }
            : {}),
        },
        include: { measurement: true },
      });
      createdItems.push(createdItem);
    }
    const created = { ...saleRow, items: createdItems };

    const createdPayments = [];
    for (const p of payments) {
      const paymentRow = await tx.salePayment.create({
        data: { saleId: created.id, method: p.method, amount: p.amount, installments: p.installments, notes: p.notes },
      });
      createdPayments.push(paymentRow);

      if (p.method === PaymentMethod.CREDIARIO) {
        const firstDue =
          p.firstInstallmentDueDate ?? new Date(Date.now() + DEFAULT_INSTALLMENT_DAYS * 24 * 60 * 60 * 1000);
        const plan = buildInstallmentPlan(p.amount, p.installments, firstDue);
        await tx.installment.createMany({
          data: plan.map((row) => ({
            tenantId,
            saleId: created.id,
            paymentId: paymentRow.id,
            number: row.number,
            amount: row.amount,
            dueDate: row.dueDate,
          })),
        });
      }
    }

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

    return { created: { ...created, payments: createdPayments }, lowStockLensIds };
  });

  return { sale: created, lowStockLensIds };
}
