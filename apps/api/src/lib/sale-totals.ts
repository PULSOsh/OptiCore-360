import { PaymentMethod } from '@opticore/database';

export function toNumber(value: unknown): number {
  return Number(value as number | string);
}

export function computeItemsTotal(items: { quantity: number; unitPrice: unknown; discount: unknown }[]) {
  return items.reduce((sum, item) => {
    return sum + item.quantity * toNumber(item.unitPrice) - toNumber(item.discount);
  }, 0);
}

export function sumRealPayments(payments: { amount: unknown; method: unknown }[]): number {
  // CREDIARIO nao e dinheiro recebido, e uma divida assumida pelo cliente para pagar depois.
  // Contar como "pago" faria a venda fechar com saldo zero na hora da venda, escondendo a divida.
  return payments
    .filter((p) => p.method !== PaymentMethod.CREDIARIO)
    .reduce((sum, p) => sum + toNumber(p.amount), 0);
}

export function computeSaleTotals(sale: {
  items: { quantity: number; unitPrice: unknown; discount: unknown }[];
  payments: { amount: unknown; method: unknown }[];
  couponDiscount?: unknown;
}) {
  const total = computeItemsTotal(sale.items) - toNumber(sale.couponDiscount ?? 0);
  const paid = sumRealPayments(sale.payments);
  return { total, paid, balance: total - paid };
}
