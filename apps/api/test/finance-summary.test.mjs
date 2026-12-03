import assert from 'node:assert/strict';
import { test } from 'node:test';

const USER_ID = '00000000-0000-4000-8000-000000000101';
const TENANT_ID = '00000000-0000-4000-8000-000000000102';
const OTHER_TENANT_ID = '00000000-0000-4000-8000-000000000103';
const UNIT_A = '00000000-0000-4000-8000-000000000104';
const UNIT_B = '00000000-0000-4000-8000-000000000105';
const UNIT_DENIED = '00000000-0000-4000-8000-000000000106';

const date = (value) => new Date(value);

function matches(value, expected) {
  if (expected && typeof expected === 'object' && !(expected instanceof Date)) {
    if ('in' in expected && !expected.in.includes(value)) return false;
    if ('not' in expected && value === expected.not) return false;
    if ('gte' in expected && value < expected.gte) return false;
    if ('lt' in expected && value >= expected.lt) return false;
    return true;
  }
  return value === expected;
}

function matchesWhere(row, where) {
  return Object.entries(where).every(([field, expected]) => matches(row[field], expected));
}

function makeMemoryPrisma() {
  let state;
  const db = {
    reset() {
      state = { users: [], sales: [], payments: [], expenses: [], financialCalls: 0 };
    },
    seed(rows) {
      for (const [kind, values] of Object.entries(rows)) state[kind].push(...values);
    },
    get financialCalls() { return state.financialCalls; },
    user: {
      findUnique: async ({ where }) => state.users.find((user) => user.id === where.id) ?? null,
    },
    sale: {
      findMany: async ({ where }) => {
        state.financialCalls++;
        return state.sales.filter((sale) => matchesWhere(sale, where)).map((sale) => ({
          ...sale,
          items: [{ quantity: 1, unitPrice: sale.price, discount: '0' }],
          payments: state.payments.filter((payment) => payment.saleId === sale.id),
          couponDiscount: '0',
        }));
      },
    },
    salePayment: {
      findMany: async ({ where }) => {
        state.financialCalls++;
        return state.payments.filter((payment) => {
          const sale = state.sales.find((candidate) => candidate.id === payment.saleId);
          return sale && matchesWhere(payment, { method: where.method, createdAt: where.createdAt })
            && matchesWhere(sale, where.sale);
        }).map((payment) => {
          const sale = state.sales.find((candidate) => candidate.id === payment.saleId);
          return { amount: payment.amount, sale: { type: sale.type, saleDate: sale.saleDate, status: sale.status } };
        });
      },
      aggregate: async ({ where }) => {
        state.financialCalls++;
        const filtered = state.payments.filter((payment) => {
          const sale = state.sales.find((candidate) => candidate.id === payment.saleId);
          return sale && matchesWhere(payment, { method: where.method, createdAt: where.createdAt })
            && matchesWhere(sale, where.sale);
        });
        return {
          _count: { _all: filtered.length },
          _sum: { amount: filtered.length ? filtered.reduce((sum, payment) => sum + Number(payment.amount), 0) : null },
        };
      },
    },
    expense: {
      findMany: async ({ where }) => {
        state.financialCalls++;
        return state.expenses.filter((expense) => matchesWhere(expense, where));
      },
      aggregate: async ({ where }) => {
        state.financialCalls++;
        const filtered = state.expenses.filter((expense) => matchesWhere(expense, where));
        return { _sum: { amount: filtered.length ? filtered.reduce((sum, expense) => sum + Number(expense.amount), 0) : null } };
      },
    },
  };
  db.reset();
  return db;
}

const db = makeMemoryPrisma();
globalThis.__opticorePrisma = db;
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://unused:unused@127.0.0.1:1/unused';
process.env.REDIS_URL = 'redis://127.0.0.1:1';
process.env.JWT_SECRET = 'local-test-secret-never-used-outside-this-process';
process.env.COOKIE_SECRET = 'local-test-cookie-never-used-outside-this-process';

const [{ default: Fastify }, { default: cookie }, { prisma }, { financeRoutes }, { signSession }] = await Promise.all([
  import('fastify'),
  import('@fastify/cookie'),
  import('@opticore/database'),
  import('../src/routes/finance.ts'),
  import('../src/lib/jwt.ts'),
]);
assert.equal(prisma, db, 'tests must not construct or connect the production Prisma client');

const sale = (id, unitId, type, status, saleDate, price, tenantId = TENANT_ID) => ({
  id, tenantId, unitId, type, status, saleDate: date(saleDate), price: String(price),
});
const payment = (saleId, method, amount, createdAt) => ({
  saleId, method, amount: String(amount), createdAt: date(createdAt),
});
const expense = (unitId, status, amount, paidAt, tenantId = TENANT_ID) => ({
  tenantId, unitId, status, amount: String(amount), paidAt: paidAt ? date(paidAt) : null,
});

function seed(permissions = ['financial.view']) {
  db.reset();
  db.seed({
    users: [{
      id: USER_ID,
      tenantId: TENANT_ID,
      isActive: true,
      memberships: [UNIT_A, UNIT_B].map((unitId) => ({
        unitId,
        role: { permissions: permissions.map((code) => ({ permission: { code } })) },
      })),
    }],
    sales: [
      sale('current-optical', UNIT_A, 'VENDA', 'PARCIAL', '2026-09-01T03:00:00.000Z', 100),
      sale('current-repair', UNIT_A, 'CONSERTO', 'PARCIAL', '2026-10-01T02:59:59.999Z', 40),
      sale('old-optical', UNIT_A, 'VENDA', 'PAGA', '2026-08-20T12:00:00.000Z', 60),
      sale('old-repair', UNIT_A, 'CONSERTO', 'PAGA', '2026-08-10T12:00:00.000Z', 20),
      sale('cancelled', UNIT_A, 'VENDA', 'CANCELADA', '2026-09-10T12:00:00.000Z', 70),
      sale('next-month', UNIT_A, 'VENDA', 'PAGA', '2026-10-01T03:00:00.000Z', 90),
      sale('unit-b', UNIT_B, 'VENDA', 'PAGA', '2026-09-12T12:00:00.000Z', 200),
      sale('denied-unit', UNIT_DENIED, 'VENDA', 'PAGA', '2026-09-12T12:00:00.000Z', 500),
      sale('foreign-tenant', UNIT_A, 'VENDA', 'PAGA', '2026-09-12T12:00:00.000Z', 700, OTHER_TENANT_ID),
    ],
    payments: [
      payment('current-optical', 'PIX', 30, '2026-09-01T03:00:00.000Z'),
      payment('old-optical', 'DINHEIRO', 15, '2026-09-15T12:00:00.000Z'),
      payment('current-repair', 'PIX', 20, '2026-09-30T12:00:00.000Z'),
      payment('old-repair', 'DINHEIRO', 5, '2026-09-20T12:00:00.000Z'),
      payment('current-optical', 'CREDIARIO', 50, '2026-09-10T12:00:00.000Z'),
      payment('cancelled', 'PIX', 7, '2026-09-01T03:00:00.000Z'),
      payment('cancelled', 'DINHEIRO', 8, '2026-10-01T02:59:59.999Z'),
      payment('cancelled', 'CREDIARIO', 100, '2026-09-10T12:00:00.000Z'),
      payment('unit-b', 'PIX', 50, '2026-09-16T12:00:00.000Z'),
      payment('denied-unit', 'PIX', 100, '2026-09-16T12:00:00.000Z'),
      payment('foreign-tenant', 'PIX', 100, '2026-09-16T12:00:00.000Z'),
      payment('current-optical', 'PIX', 2, '2026-09-01T02:59:59.999Z'),
      payment('current-optical', 'PIX', 3, '2026-10-01T03:00:00.000Z'),
    ],
    expenses: [
      expense(UNIT_A, 'PAGO', 10, '2026-09-01T03:00:00.000Z'),
      expense(UNIT_A, 'PAGO', 99, '2026-10-01T03:00:00.000Z'),
      expense(UNIT_A, 'PENDENTE', 8, null),
      expense(UNIT_A, 'CANCELADO', 100, null),
      expense(UNIT_B, 'PAGO', 20, '2026-09-16T12:00:00.000Z'),
      expense(UNIT_B, 'PENDENTE', 12, null),
      expense(UNIT_DENIED, 'PAGO', 300, '2026-09-16T12:00:00.000Z'),
      expense(UNIT_A, 'PAGO', 400, '2026-09-16T12:00:00.000Z', OTHER_TENANT_ID),
    ],
  });
}

async function setup(t, permissions) {
  seed(permissions);
  const app = Fastify({ logger: false });
  await app.register(cookie);
  await app.register(financeRoutes);
  t.after(async () => { await app.close(); });
  const token = signSession({ sub: USER_ID, tenantId: TENANT_ID });
  return (url, authenticated = true) => app.inject({
    method: 'GET',
    url,
    ...(authenticated ? { headers: { cookie: `opticore_session=${token}` } } : {}),
  });
}

test('separates accrual, recorded receipts by sale period, cancelled payments, and paid expenses for one unit', async (t) => {
  const request = await setup(t);
  const response = await request(`/finance/summary?month=2026-09&unitId=${UNIT_A}`);
  assert.equal(response.statusCode, 200, response.body);
  const summary = response.json();
  assert.deepEqual(summary.period, { month: '2026-09', unitId: UNIT_A });
  assert.deepEqual(summary.byType, {
    VENDA: { revenue: 100, received: 60, receivedFromPeriod: 30, receivedFromOtherPeriods: 15, receivedFromCancelled: 15, salesCount: 1 },
    CONSERTO: { revenue: 40, received: 25, receivedFromPeriod: 20, receivedFromOtherPeriods: 5, receivedFromCancelled: 0, salesCount: 1 },
  });
  assert.deepEqual(summary.paymentExceptions, { count: 2, amount: 15 });
  assert.equal(summary.revenueThisMonth, 140);
  assert.equal(summary.receivedThisMonth, 85);
  assert.equal(summary.expensesPaidThisMonth, 10);
  assert.equal(summary.netThisMonth, 75);
  assert.equal(summary.receivableOutstanding, 85);
  assert.equal(summary.payablePending, 8);
  assert.equal(summary.salesCountThisMonth, 1);
  assert.equal(summary.operationsCountThisMonth, 2);
});

test('without unitId aggregates only units authorized for financial.view', async (t) => {
  const request = await setup(t);
  const response = await request('/finance/summary?month=2026-09');
  assert.equal(response.statusCode, 200, response.body);
  const summary = response.json();
  assert.deepEqual(summary.period, { month: '2026-09', unitId: null });
  assert.equal(summary.revenueThisMonth, 340);
  assert.equal(summary.receivedThisMonth, 135);
  assert.equal(summary.expensesPaidThisMonth, 30);
  assert.equal(summary.netThisMonth, 105);
  assert.equal(summary.receivableOutstanding, 85);
  assert.equal(summary.payablePending, 20);
  assert.deepEqual(summary.paymentExceptions, { count: 2, amount: 15 });
});

test('defaults to the current Fortaleza month and preserves zero totals for an empty period', async (t) => {
  const request = await setup(t);
  const current = await request('/finance/summary');
  assert.equal(current.statusCode, 200, current.body);
  const today = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit' })
    .formatToParts(new Date());
  const year = today.find((part) => part.type === 'year').value;
  const month = today.find((part) => part.type === 'month').value;
  assert.deepEqual(current.json().period, { month: `${year}-${month}`, unitId: null });

  const empty = await request('/finance/summary?month=2026-07');
  assert.equal(empty.statusCode, 200, empty.body);
  const summary = empty.json();
  assert.equal(summary.revenueThisMonth, 0);
  assert.equal(summary.receivedThisMonth, 0);
  assert.equal(summary.expensesPaidThisMonth, 0);
  assert.deepEqual(summary.paymentExceptions, { count: 0, amount: 0 });
  assert.equal(summary.receivableOutstanding, 85, 'outstanding remains an all-time, scoped balance');
});

test('rejects malformed month/unit and denies a unit without financial.view before financial queries', async (t) => {
  const request = await setup(t);
  for (const query of ['month=2026-13', 'month=2026-9', 'month=0000-01', 'unitId=not-a-uuid']) {
    const response = await request(`/finance/summary?${query}`);
    assert.equal(response.statusCode, 400, query);
  }
  const denied = await request(`/finance/summary?month=2026-09&unitId=${UNIT_DENIED}`);
  assert.equal(denied.statusCode, 403);
  assert.equal(db.financialCalls, 0);
  const unauthenticated = await request('/finance/summary?month=2026-09', false);
  assert.equal(unauthenticated.statusCode, 401);
});

test('a signed-in user without financial.view cannot read the summary', async (t) => {
  const request = await setup(t, []);
  const response = await request('/finance/summary?month=2026-09');
  assert.equal(response.statusCode, 403);
  assert.equal(db.financialCalls, 0);
});
