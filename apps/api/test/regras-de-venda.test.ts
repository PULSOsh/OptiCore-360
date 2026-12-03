import './_env-teste';
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { computeItemsTotal, sumRealPayments, computeSaleTotals } from '../src/lib/sale-totals';
import { buildInstallmentPlan } from '../src/lib/installments';
import { signSession, verifySession } from '../src/lib/jwt';
import { hashPassword, verifyPassword } from '../src/lib/password';

describe('Totais de venda (sale-totals)', () => {
  test('soma itens considerando quantidade e desconto', () => {
    assert.equal(computeItemsTotal([
      { quantity: 1, unitPrice: '389.90', discount: '0' },
      { quantity: 2, unitPrice: 180, discount: 20 },
    ]), 729.9);
  });
  test('crediário NÃO conta como dinheiro recebido', () => {
    assert.equal(sumRealPayments([{ method: 'PIX', amount: 300 }, { method: 'CREDIARIO', amount: 700 }]), 300);
  });
  test('calcula total, pago e saldo com cupom', () => {
    const r = computeSaleTotals({
      items: [{ quantity: 1, unitPrice: 1000, discount: 0 }],
      payments: [{ method: 'CARTAO_CREDITO', amount: 500 }, { method: 'CREDIARIO', amount: 400 }],
      couponDiscount: 100,
    });
    assert.deepEqual(r, { total: 900, paid: 500, balance: 400 });
  });
});

describe('Plano de parcelas do crediário (installments)', () => {
  test('soma das parcelas bate exatamente com o valor financiado', () => {
    const plan = buildInstallmentPlan(818, 3, new Date('2027-01-02T12:00:00Z'));
    assert.deepEqual(plan.map((p) => p.amount), [272.66, 272.66, 272.68]);
    assert.equal(Math.round(plan.reduce((s, p) => s + p.amount, 0) * 100) / 100, 818);
  });
  test('vencimentos mensais consecutivos', () => {
    const plan = buildInstallmentPlan(300, 3, new Date('2027-01-10T12:00:00Z'));
    assert.deepEqual(plan.map((p) => p.dueDate.getUTCMonth()), [0, 1, 2]);
  });
  test('quantidade inválida vira 1 parcela', () => {
    assert.equal(buildInstallmentPlan(100, 0, new Date()).length, 1);
  });
});

describe('Segurança (jwt e password)', () => {
  test('sessão assinada é validada e token adulterado é rejeitado', () => {
    const token = signSession({ sub: 'user-1' } as any);
    assert.equal(verifySession(token)?.sub, 'user-1');
    assert.equal(verifySession(token.slice(0, -2) + 'xx'), null);
  });
  test('senha com hash argon2 confere e senha errada falha', async () => {
    const h = await hashPassword('SenhaDeTeste123');
    assert.notEqual(h, 'SenhaDeTeste123');
    assert.equal(await verifyPassword(h, 'SenhaDeTeste123'), true);
    assert.equal(await verifyPassword(h, 'outra-senha'), false);
  });
});
