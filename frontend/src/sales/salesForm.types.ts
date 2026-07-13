import {
  SALE_ITEM_CATEGORY,
  SALE_PAYMENT_METHOD,
  SALE_TYPE,
  type SaleInstallment,
  type SaleItem,
  type SaleItemCategory,
  type SalePayment,
  type SalePaymentMethod,
  type SalePayload,
  type SaleType,
} from '../types';

export const SALE_STEP = {
  CUSTOMER: 0,
  PRODUCTS: 1,
  OPTICAL: 2,
  CONDITIONS: 3,
  PAYMENT: 4,
  REVIEW: 5,
} as const;

export const SALE_STEPS = [
  { label: 'Cliente', shortLabel: 'Cliente' },
  { label: 'Produtos', shortLabel: 'Itens' },
  { label: 'Dados ópticos', shortLabel: 'Óptica' },
  { label: 'Condições', shortLabel: 'Condição' },
  { label: 'Pagamento', shortLabel: 'Pagamento' },
  { label: 'Revisão', shortLabel: 'Revisão' },
] as const;

export const CATEGORY_LABELS: Record<SaleItemCategory, string> = {
  FRAME: 'Armação',
  LENS: 'Lentes',
  TREATMENT: 'Tratamento',
  ACCESSORY: 'Acessório',
  SERVICE: 'Serviço',
};

export const PAYMENT_LABELS: Record<SalePaymentMethod, string> = {
  PIX: 'PIX',
  CASH: 'Dinheiro',
  DEBIT_CARD: 'Cartão de débito',
  CREDIT_CARD: 'Cartão de crédito',
  STORE_CREDIT: 'Crediário da loja',
};

export interface SaleDraft {
  type: SaleType;
  customerId: string;
  sellerName: string;
  expectedDelivery: string;
  quoteValidUntil: string;
  notes: string;
  discountBasisPoints: number;
  prescriptionId: string;
  measurementId: string;
  items: SaleItem[];
  payments: SalePayment[];
  installments: SaleInstallment[];
}

export function emptySaleDraft(type: SaleType): SaleDraft {
  const quoteDate = new Date();
  quoteDate.setDate(quoteDate.getDate() + 7);
  return {
    type,
    customerId: '',
    sellerName: 'Sofia Consultora',
    expectedDelivery: '',
    quoteValidUntil: quoteDate.toISOString().slice(0, 10),
    notes: '',
    discountBasisPoints: 0,
    prescriptionId: '',
    measurementId: '',
    items: [],
    payments: [],
    installments: [],
  };
}

export function newManualItem(category: SaleItemCategory = SALE_ITEM_CATEGORY.FRAME): SaleItem {
  return {
    category,
    description: '',
    quantity: 1,
    unitPriceCents: 0,
    discountCents: 0,
    discountBasisPoints: 0,
    warrantyMonths: category === SALE_ITEM_CATEGORY.FRAME ? 6 : 3,
  };
}

export function discountCentsFor(subtotalCents: number, discountBasisPoints: number): number {
  return Math.round((subtotalCents * discountBasisPoints) / 10_000);
}

export function basisPointsForDiscount(discountCents: number, subtotalCents: number): number {
  if (subtotalCents <= 0) return 0;
  return Math.min(10_000, Math.max(0, Math.round((discountCents * 10_000) / subtotalCents)));
}

export function saleTotals(draft: SaleDraft) {
  const subtotalCents = draft.items.reduce(
    (total, item) =>
      total +
      item.quantity * item.unitPriceCents -
      discountCentsFor(item.quantity * item.unitPriceCents, item.discountBasisPoints ?? 0),
    0,
  );
  const discountCents = discountCentsFor(subtotalCents, draft.discountBasisPoints);
  const totalCents = Math.max(0, subtotalCents - discountCents);
  const paidCents = draft.payments.reduce((total, payment) => total + payment.amountCents, 0);
  return {
    subtotalCents,
    discountCents,
    totalCents,
    paidCents,
    balanceCents: Math.max(0, totalCents - paidCents),
  };
}

export function toSalePayload(draft: SaleDraft, type = draft.type): SalePayload {
  return {
    type,
    customerId: draft.customerId,
    sellerName: draft.sellerName || undefined,
    expectedDelivery: draft.expectedDelivery || undefined,
    quoteValidUntil: draft.quoteValidUntil || undefined,
    notes: draft.notes || undefined,
    discountBasisPoints: draft.discountBasisPoints,
    prescriptionId: draft.prescriptionId || undefined,
    measurementId: draft.measurementId || undefined,
    items: draft.items.map((item) => ({
      inventoryItemId: item.inventoryItemId || undefined,
      category: item.category,
      description: item.description,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      discountBasisPoints: item.discountBasisPoints ?? 0,
      warrantyMonths: item.warrantyMonths,
    })),
    payments: draft.payments.map((payment) => ({
      method: payment.method,
      amountCents: payment.amountCents,
      notes: payment.notes || undefined,
    })),
    installments: draft.installments.map((installment) => ({
      number: installment.number,
      amountCents: installment.amountCents,
      dueDate: installment.dueDate,
    })),
  };
}

export const DEFAULT_PAYMENT_METHOD = SALE_PAYMENT_METHOD.PIX;
export const DEFAULT_SALE_TYPE = SALE_TYPE.SALE;
