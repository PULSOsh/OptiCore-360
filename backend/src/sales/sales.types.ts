export const SALE_TYPE = {
  QUOTE: 'QUOTE',
  SALE: 'SALE',
} as const;

export type SaleType = (typeof SALE_TYPE)[keyof typeof SALE_TYPE];

export const SALE_STATUS = {
  DRAFT: 'DRAFT',
  QUOTE: 'QUOTE',
  AWAITING_PAYMENT: 'AWAITING_PAYMENT',
  CONFIRMED: 'CONFIRMED',
  IN_PRODUCTION: 'IN_PRODUCTION',
  READY: 'READY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
  LOST: 'LOST',
} as const;

export type SaleStatus = (typeof SALE_STATUS)[keyof typeof SALE_STATUS];

export const ITEM_CATEGORY = {
  FRAME: 'FRAME',
  LENS: 'LENS',
  TREATMENT: 'TREATMENT',
  ACCESSORY: 'ACCESSORY',
  SERVICE: 'SERVICE',
} as const;

export type ItemCategory = (typeof ITEM_CATEGORY)[keyof typeof ITEM_CATEGORY];

export const PAYMENT_METHOD = {
  PIX: 'PIX',
  CASH: 'CASH',
  DEBIT_CARD: 'DEBIT_CARD',
  CREDIT_CARD: 'CREDIT_CARD',
  STORE_CREDIT: 'STORE_CREDIT',
} as const;

export type PaymentMethod = (typeof PAYMENT_METHOD)[keyof typeof PAYMENT_METHOD];

export const INSTALLMENT_STATUS = {
  PENDING: 'PENDING',
  PAID: 'PAID',
  OVERDUE: 'OVERDUE',
  CANCELLED: 'CANCELLED',
} as const;

export interface SaleItemInput {
  inventoryItemId?: string | undefined;
  category: ItemCategory;
  description: string;
  quantity: number;
  unitPriceCents: number;
  discountBasisPoints: number;
  warrantyMonths: number;
}

export interface SalePaymentInput {
  method: PaymentMethod;
  amountCents: number;
  notes?: string | undefined;
}

export interface SaleInstallmentInput {
  number: number;
  amountCents: number;
  dueDate: string;
}

export interface SaleInput {
  type: SaleType;
  customerId: string;
  sellerName?: string | undefined;
  expectedDelivery?: string | undefined;
  quoteValidUntil?: string | undefined;
  notes?: string | undefined;
  discountBasisPoints: number;
  prescriptionId?: string | undefined;
  measurementId?: string | undefined;
  items: SaleItemInput[];
  payments: SalePaymentInput[];
  installments: SaleInstallmentInput[];
}

export interface SaleTotals {
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  paidCents: number;
  balanceCents: number;
}

export class SalesDomainError extends Error {
  readonly code: string;
  readonly status: number;
  readonly fieldErrors: Record<string, string> | undefined;

  constructor(code: string, message: string, status = 400, fieldErrors?: Record<string, string>) {
    super(message);
    this.code = code;
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}
