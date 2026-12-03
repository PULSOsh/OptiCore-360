import assert from 'node:assert/strict';
import { test } from 'node:test';

const tenantId = '00000000-0000-4000-8000-000000000201';
const unitId = '00000000-0000-4000-8000-000000000202';
const userId = '00000000-0000-4000-8000-000000000203';
let saleWhere;
const db = {
  user: { findUnique: async () => ({
    id: userId, tenantId, isActive: true,
    memberships: [{ unitId, unit: { id: unitId, name: 'Loja' }, role: { permissions: [{ permission: { code: 'goal.view' } }] } }],
  }) },
  salesGoal: { findMany: async () => [] },
  sale: { findMany: async ({ where }) => { saleWhere = where; return []; } },
};
globalThis.__opticorePrisma = db;
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://unused:unused@127.0.0.1:1/unused';
process.env.REDIS_URL = 'redis://127.0.0.1:1';
process.env.JWT_SECRET = 'local-test-secret-never-used-outside-this-process';
process.env.COOKIE_SECRET = 'local-test-cookie-never-used-outside-this-process';

const [{ default: Fastify }, { default: cookie }, { prisma }, { goalRoutes }, { signSession }] = await Promise.all([
  import('fastify'), import('@fastify/cookie'), import('@opticore/database'),
  import('../src/routes/goals.ts'), import('../src/lib/jwt.ts'),
]);
assert.equal(prisma, db);

test('optical goal uses the Fortaleza month and rejects invalid filters', async (t) => {
  const app = Fastify({ logger: false });
  await app.register(cookie);
  await app.register(goalRoutes);
  t.after(() => app.close());
  const headers = { cookie: `opticore_session=${signSession({ sub: userId, tenantId })}` };

  const result = await app.inject({ method: 'GET', url: '/sales-goals?year=2026&month=9', headers });
  assert.equal(result.statusCode, 200, result.body);
  assert.equal(result.json().goals[0].achievedAmount, 0);
  assert.equal(saleWhere.type, 'VENDA');
  assert.equal(saleWhere.saleDate.gte.toISOString(), '2026-09-01T03:00:00.000Z');
  assert.equal(saleWhere.saleDate.lt.toISOString(), '2026-10-01T03:00:00.000Z');

  const invalid = await app.inject({ method: 'GET', url: '/sales-goals?year=2026&month=13', headers });
  assert.equal(invalid.statusCode, 400);
  assert.equal(invalid.json().error, 'filtros_invalidos');
});
