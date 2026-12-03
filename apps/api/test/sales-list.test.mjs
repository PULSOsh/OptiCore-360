import assert from 'node:assert/strict';
import { test } from 'node:test';

const unitA = '00000000-0000-4000-8000-000000000011';
const unitB = '00000000-0000-4000-8000-000000000012';
const tenantId = '00000000-0000-4000-8000-000000000013';
const userId = '00000000-0000-4000-8000-000000000014';
let findWhere;
let countWhere;
const sale = {
  id: '00000000-0000-4000-8000-000000000015',
  tenantId,
  unitId: unitA,
  status: 'PAGA',
  saleDate: new Date('2026-09-10T12:00:00Z'),
  couponDiscount: 0,
  items: [{ quantity: 1, unitPrice: 100, discount: 0 }],
  payments: [],
  installments: [],
};
const db = {
  user: {
    findUnique: async () => ({
      id: userId,
      tenantId,
      isActive: true,
      memberships: [
        { unitId: unitA, role: { permissions: [{ permission: { code: 'sale.view' } }] } },
        { unitId: unitB, role: { permissions: [] } },
      ],
    }),
  },
  sale: {
    findMany: async ({ where }) => { findWhere = where; return [sale]; },
    count: async ({ where }) => { countWhere = where; return 301; },
  },
};
globalThis.__opticorePrisma = db;
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://unused:unused@127.0.0.1:1/unused';
process.env.REDIS_URL = 'redis://127.0.0.1:1';
process.env.JWT_SECRET = 'local-test-secret-never-used-outside-this-process';
process.env.COOKIE_SECRET = 'local-test-cookie-never-used-outside-this-process';

const [{ default: Fastify }, { default: cookie }, { prisma }, { saleRoutes }, { signSession }] = await Promise.all([
  import('fastify'),
  import('@fastify/cookie'),
  import('@opticore/database'),
  import('../src/routes/sales.ts'),
  import('../src/lib/jwt.ts'),
]);
assert.equal(prisma, db);

test('sales report counts safely, scopes units and uses Fortaleza dates', async (t) => {
  const app = Fastify({ logger: false });
  await app.register(cookie);
  await app.register(saleRoutes);
  t.after(() => app.close());
  const token = signSession({ sub: userId, tenantId });
  const headers = { cookie: `opticore_session=${token}` };

  const denied = await app.inject({ method: 'GET', url: `/sales?unitId=${unitB}`, headers });
  assert.equal(denied.statusCode, 403, denied.body);
  assert.equal(findWhere, undefined);
  assert.equal(countWhere, undefined);

  const allowed = await app.inject({ method: 'GET', url: `/sales?unitId=${unitA}&type=VENDA`, headers });
  assert.equal(allowed.statusCode, 200, allowed.body);
  assert.equal(allowed.json().totalCount, 301);
  assert.equal(allowed.json().sales[0].total, 100);
  assert.equal(findWhere.tenantId, tenantId);
  assert.equal(findWhere.unitId, unitA);
  assert.equal(findWhere.type, 'VENDA');
  assert.deepEqual(countWhere, findWhere);

  const calendar = await app.inject({ method: 'GET', url: '/sales?from=2026-09-30&to=2026-09-30', headers });
  assert.equal(calendar.statusCode, 200, calendar.body);
  assert.equal(findWhere.saleDate.gte.toISOString(), '2026-09-30T03:00:00.000Z');
  assert.equal(findWhere.saleDate.lte.toISOString(), '2026-10-01T02:59:59.999Z');

  const impossibleRange = await app.inject({ method: 'GET', url: '/sales?to=2026-02-30', headers });
  assert.equal(impossibleRange.statusCode, 400);
  assert.equal(impossibleRange.json().error, 'periodo_invalido');

  const impossibleEdit = await app.inject({ method: 'PATCH', url: `/sales/${sale.id}/date`, headers, payload: { saleDate: '2026-02-30' } });
  assert.equal(impossibleEdit.statusCode, 400);
  const impossibleDirect = await app.inject({ method: 'POST', url: `/customers/${userId}/sales`, headers, payload: {
    saleDate: '2026-02-30', items: [{ description: 'Óculos', unitPrice: 100 }],
  } });
  assert.equal(impossibleDirect.statusCode, 400);
  const impossibleConvert = await app.inject({ method: 'POST', url: `/budgets/${userId}/convert`, headers, payload: { saleDate: '2026-02-30' } });
  assert.equal(impossibleConvert.statusCode, 400);
});
