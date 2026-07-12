import {
  ITEM_CATEGORY,
  PAYMENT_METHOD,
  SALE_TYPE,
  SalesDomainError,
  type ItemCategory,
  type PaymentMethod,
  type SaleInput,
  type SaleInstallmentInput,
  type SaleItemInput,
  type SalePaymentInput,
  type SaleTotals,
  type SaleType,
} from './sales.types';

const itemCategories = new Set<string>(Object.values(ITEM_CATEGORY));
const paymentMethods = new Set<string>(Object.values(PAYMENT_METHOD));
const saleTypes = new Set<string>(Object.values(SALE_TYPE));

function integer(value: unknown, fallback = 0) {
  const numeric = Number(value);
  return Number.isInteger(numeric) ? numeric : fallback;
}

function optionalText(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function dateText(value: unknown, field: string) {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw new SalesDomainError('VALIDATION_ERROR', 'Revise as datas informadas.', 400, {
      [field]: 'Data inválida.',
    });
  }
  return value;
}

function parseItem(value: unknown, index: number): SaleItemInput {
  if (!value || typeof value !== 'object') {
    throw new SalesDomainError('VALIDATION_ERROR', 'Adicione produtos válidos à venda.');
  }
  const item = value as Record<string, unknown>;
  const category = typeof item.category === 'string' ? item.category : '';
  const description = optionalText(item.description);
  const quantity = integer(item.quantity);
  const unitPriceCents = integer(item.unitPriceCents, -1);
  const discountCents = integer(item.discountCents);
  const warrantyMonths = integer(item.warrantyMonths);

  if (!itemCategories.has(category) || !description || quantity < 1 || unitPriceCents < 0) {
    throw new SalesDomainError('VALIDATION_ERROR', 'Revise os produtos da venda.', 400, {
      ['items.' + index]: 'Categoria, descrição, quantidade e preço são obrigatórios.',
    });
  }
  if (discountCents < 0 || discountCents > quantity * unitPriceCents) {
    throw new SalesDomainError('VALIDATION_ERROR', 'O desconto do item é inválido.', 400, {
      ['items.' + index + '.discountCents']: 'O desconto não pode superar o valor do item.',
    });
  }

  return {
    inventoryItemId: optionalText(item.inventoryItemId),
    category: category as ItemCategory,
    description,
    quantity,
    unitPriceCents,
    discountCents,
    warrantyMonths: Math.max(0, warrantyMonths),
  };
}

function parsePayment(value: unknown, index: number): SalePaymentInput {
  if (!value || typeof value !== 'object') {
    throw new SalesDomainError('VALIDATION_ERROR', 'Revise as formas de pagamento.');
  }
  const payment = value as Record<string, unknown>;
  const method = typeof payment.method === 'string' ? payment.method : '';
  const amountCents = integer(payment.amountCents, -1);
  if (!paymentMethods.has(method) || amountCents <= 0) {
    throw new SalesDomainError('VALIDATION_ERROR', 'Revise as formas de pagamento.', 400, {
      ['payments.' + index]: 'Método e valor positivo são obrigatórios.',
    });
  }
  return {
    method: method as PaymentMethod,
    amountCents,
    notes: optionalText(payment.notes),
  };
}

function parseInstallment(value: unknown, index: number): SaleInstallmentInput {
  if (!value || typeof value !== 'object') {
    throw new SalesDomainError('VALIDATION_ERROR', 'Revise as parcelas.');
  }
  const installment = value as Record<string, unknown>;
  const number = integer(installment.number);
  const amountCents = integer(installment.amountCents, -1);
  const dueDate = dateText(installment.dueDate, 'installments.' + index + '.dueDate');
  if (number < 1 || amountCents <= 0 || !dueDate) {
    throw new SalesDomainError('VALIDATION_ERROR', 'Revise as parcelas.', 400, {
      ['installments.' + index]: 'Número, valor e vencimento são obrigatórios.',
    });
  }
  return { number, amountCents, dueDate };
}

export function parseSaleInput(body: unknown): { input: SaleInput; totals: SaleTotals } {
  if (!body || typeof body !== 'object') {
    throw new SalesDomainError('VALIDATION_ERROR', 'Informe os dados da venda.');
  }
  const payload = body as Record<string, unknown>;
  const type = typeof payload.type === 'string' ? payload.type : '';
  const customerId = optionalText(payload.customerId);
  if (!saleTypes.has(type) || !customerId) {
    throw new SalesDomainError('VALIDATION_ERROR', 'Selecione o cliente e o tipo da operação.');
  }

  const items = Array.isArray(payload.items) ? payload.items.map(parseItem) : [];
  if (!items.length) {
    throw new SalesDomainError('VALIDATION_ERROR', 'Adicione pelo menos um produto.', 400, {
      items: 'Adicione pelo menos um produto.',
    });
  }

  const payments = Array.isArray(payload.payments) ? payload.payments.map(parsePayment) : [];
  const installments = Array.isArray(payload.installments)
    ? payload.installments.map(parseInstallment)
    : [];
  const discountCents = integer(payload.discountCents);
  const subtotalCents = items.reduce(
    (total, item) => total + item.quantity * item.unitPriceCents - item.discountCents,
    0,
  );

  if (discountCents < 0 || discountCents > subtotalCents) {
    throw new SalesDomainError('VALIDATION_ERROR', 'O desconto geral é inválido.', 400, {
      discountCents: 'O desconto não pode superar o subtotal.',
    });
  }

  const totalCents = subtotalCents - discountCents;
  const paidCents = payments.reduce((total, payment) => total + payment.amountCents, 0);
  const balanceCents = totalCents - paidCents;
  if (balanceCents < 0) {
    throw new SalesDomainError('PAYMENT_EXCEEDS_TOTAL', 'Os pagamentos superam o total da venda.');
  }

  const installmentTotal = installments.reduce(
    (total, installment) => total + installment.amountCents,
    0,
  );
  if (type === SALE_TYPE.SALE && installmentTotal !== balanceCents) {
    throw new SalesDomainError(
      'INSTALLMENT_MISMATCH',
      balanceCents > 0
        ? 'Organize todo o saldo restante em parcelas.'
        : 'Remova parcelas quando não houver saldo restante.',
    );
  }

  return {
    input: {
      type: type as SaleType,
      customerId,
      sellerName: optionalText(payload.sellerName),
      expectedDelivery: dateText(payload.expectedDelivery, 'expectedDelivery'),
      quoteValidUntil: dateText(payload.quoteValidUntil, 'quoteValidUntil'),
      notes: optionalText(payload.notes),
      discountCents,
      prescriptionId: optionalText(payload.prescriptionId),
      measurementId: optionalText(payload.measurementId),
      items,
      payments,
      installments,
    },
    totals: { subtotalCents, discountCents, totalCents, paidCents, balanceCents },
  };
}
