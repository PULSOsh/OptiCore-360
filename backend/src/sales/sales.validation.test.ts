import assert from 'node:assert/strict';
import test from 'node:test';

import { SALE_TYPE } from './sales.types';
import { parseSaleInput } from './sales.validation';
import { effectiveDiscountLimit } from './sales.discounts';

const basePayload = {
  type: SALE_TYPE.SALE,
  customerId: 'customer-1',
  discountBasisPoints: 0,
  items: [
    {
      category: 'FRAME',
      description: 'Armação',
      quantity: 1,
      unitPriceCents: 50000,
      discountBasisPoints: 0,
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

test('calcula desconto de 12,5% arredondando centavos e aplicando item antes do geral', () => {
  const result = parseSaleInput({
    ...basePayload,
    type: SALE_TYPE.QUOTE,
    discountBasisPoints: 1_250,
    items: [{ ...basePayload.items[0], unitPriceCents: 101, discountBasisPoints: 1_250 }],
    payments: [],
    installments: [],
  });
  assert.deepEqual(result.totals, { subtotalCents: 88, discountCents: 11, totalCents: 77, paidCents: 0, balanceCents: 77 });
});

test('aceita 0% e 100% de desconto', () => {
  assert.equal(parseSaleInput({ ...basePayload, type: SALE_TYPE.QUOTE, payments: [], installments: [], discountBasisPoints: 0 }).totals.totalCents, 50000);
  assert.equal(parseSaleInput({ ...basePayload, type: SALE_TYPE.QUOTE, payments: [], installments: [], discountBasisPoints: 10_000 }).totals.totalCents, 0);
});

test('rejeita percentual de desconto inválido', () => {
  assert.throws(
    () =>
      parseSaleInput({
        ...basePayload,
        items: [{ ...basePayload.items[0], discountBasisPoints: 10_001 }],
      }),
    /desconto do item/,
  );
});

test('aplica o menor limite entre papel, perfil e usuário, preservando zero como bloqueio', () => {
  assert.equal(effectiveDiscountLimit({ role: 'ADMIN', profileLimitBasisPoints: 1_250, userLimitBasisPoints: 500 }), 500);
  assert.equal(effectiveDiscountLimit({ role: 'CONSULTANT', profileLimitBasisPoints: null, userLimitBasisPoints: null }), 1_000);
  assert.equal(effectiveDiscountLimit({ role: 'ADMIN', profileLimitBasisPoints: 0, userLimitBasisPoints: null }), 0);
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
