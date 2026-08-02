export function toNumber(value: unknown): number {
  return Number(value as number | string);
}

export function computeItemsTotal(items: { quantity: number; unitPrice: unknown; discount: unknown }[]) {
  return items.reduce((sum, item) => {
    return sum + item.quantity * toNumber(item.unitPrice) - toNumber(item.discount);
  }, 0);
}

export function computeSaleTotals(sale: {
  items: { quantity: number; unitPrice: unknown; discount: unknown }[];
  payments: { amount: unknown }[];
  couponDiscount?: unknown;
}) {
  const total = computeItemsTotal(sale.items) - toNumber(sale.couponDiscount ?? 0);
  const paid = sale.payments.reduce((sum, p) => sum + toNumber(p.amount), 0);
  return { total, paid, balance: total - paid };
}
