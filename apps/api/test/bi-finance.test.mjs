import assert from 'node:assert/strict';
import { test } from 'node:test';

const tenantId = '00000000-0000-4000-8000-000000000301';
const unitId = '00000000-0000-4000-8000-000000000302';
const userId = '00000000-0000-4000-8000-000000000303';
const periodDate = new Date('2026-09-15T12:00:00.000Z');
const payments = [
  { amount: '100', method: 'PIX', createdAt: periodDate, sale: { unitId, status: 'CANCELADA' } },
  { amount: '50', method: 'DINHEIRO', createdAt: periodDate, sale: { unitId, status: 'PAGA' } },
];
const db = {
  user: { findUnique: async () => ({
    id: userId, tenantId, isActive: true,
    memberships: [{ unitId, role: { permissions: [{ permission: { code: 'bi.view' } }] } }],
  }) },
  unit: { findMany: async () => [{ id: unitId, name: 'Loja', type: 'MATRIZ' }] },
  sale: { findMany: async () => [] },
  salePayment: { findMany: async () => payments },
  expense: { findMany: async ({ where }) => where.status?.notIn ? [] : [
    { unitId, amount: '20', paidAt: periodDate, category: 'Operacional' },
  ] },
  purchaseOrder: { findMany: async () => [{
    unitId, receivedAt: periodDate, items: [{ quantity: 1, unitCost: '1000' }],
  }] },
  customer: { findMany: async () => [] },
  serviceOrder: { findMany: async () => [] },
  lead: { findMany: async () => [] },
  lensStock: { findMany: async () => [] },
  salesGoal: { findMany: async () => [] },
};
globalThis.__opticorePrisma = db;
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://unused:unused@127.0.0.1:1/unused';
process.env.REDIS_URL = 'redis://127.0.0.1:1';
process.env.JWT_SECRET = 'local-test-secret-never-used-outside-this-process';
process.env.COOKIE_SECRET = 'local-test-cookie-never-used-outside-this-process';

const [{ default: Fastify }, { default: cookie }, { prisma }, { biRoutes }, { signSession }] = await Promise.all([
  import('fastify'), import('@fastify/cookie'), import('@opticore/database'),
  import('../src/routes/bi.ts'), import('../src/lib/jwt.ts'),
]);
assert.equal(prisma, db);

test('BI keeps cancelled payment in recorded cash and does not treat received stock as paid expense', async (t) => {
  const app = Fastify({ logger: false });
  await app.register(cookie);
  await app.register(biRoutes);
  t.after(() => app.close());
  const headers = { cookie: `opticore_session=${signSession({ sub: userId, tenantId })}` };
  const response = await app.inject({ method: 'GET', url: '/bi/dashboard?from=2026-09-01&to=2026-09-30&focusDate=2026-09-15', headers });
  assert.equal(response.statusCode, 200, response.body);
  const result = response.json();
  assert.equal(result.summary.received, 150);
  assert.equal(result.summary.expenses, 20);
  assert.equal(result.summary.purchases, 1000);
  assert.equal(result.summary.cashResult, 130);
  assert.equal(result.summary.estimatedResult, -20);
  assert.deepEqual(result.paymentExceptions, { count: 1, amount: 100 });
  assert.equal(result.trend[0].received, 150);
  assert.equal(result.trend[0].expenses, 20);
  assert.equal(result.trend[0].purchases, 1000);
  assert.equal(result.trend[0].estimatedResult, -20);
  assert.equal(result.unitMetrics[0].cashResult, 130);
});
