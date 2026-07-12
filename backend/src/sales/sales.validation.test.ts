import assert from 'node:assert/strict';
import test from 'node:test';

import { SALE_TYPE } from './sales.types';
import { parseSaleInput } from './sales.validation';

const basePayload = {
  type: SALE_TYPE.SALE,
  customerId: 'customer-1',
  discountCents: 0,
  items: [
    {
      category: 'FRAME',
      description: 'Armação',
      quantity: 1,
      unitPriceCents: 50000,
      discountCents: 0,
      warrantyMonths: 6,
    },
  ],
  payments: [{ method: 'PIX', amountCents: 20000 }],
  installments: [
    { number: 1, amountCents: 15000, dueDate: '2026-08-10' },
    { number: 2, amountCents: 15000, dueDate: '2026-09-10' },
  ],
};

test('calcula total, entrada e saldo em centavos', () => {
  const result = parseSaleInput(basePayload);
  assert.deepEqual(result.totals, {
    subtotalCents: 50000,
    discountCents: 0,
    totalCents: 50000,
    paidCents: 20000,
    balanceCents: 30000,
  });
});

test('rejeita parcelas que não cobrem o saldo', () => {
  assert.throws(
    () =>
      parseSaleInput({
        ...basePayload,
        installments: [{ number: 1, amountCents: 29999, dueDate: '2026-08-10' }],
      }),
    /saldo restante/,
  );
});

test('rejeita desconto maior que o item', () => {
  assert.throws(
    () =>
      parseSaleInput({
        ...basePayload,
        items: [{ ...basePayload.items[0], discountCents: 50001 }],
      }),
    /desconto do item/,
  );
});

test('orçamento pode ser salvo sem pagamento', () => {
  const result = parseSaleInput({
    ...basePayload,
    type: SALE_TYPE.QUOTE,
    payments: [],
    installments: [],
  });
  assert.equal(result.totals.balanceCents, 50000);
});
