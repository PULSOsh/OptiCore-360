import assert from 'node:assert/strict';
import { test } from 'node:test';

// Installed before importing the API: the production Prisma singleton is never
// constructed and no test can connect to a database.
function makeMemoryPrisma() {
  let state;
  let transactionQueue;
  let failAudit = false;
  let beforeOrderRead = null;
  let auditCalls;

  function reset() {
    state = {
      users: new Map(),
      orders: new Map(),
      customers: new Map(),
      prescriptions: new Map(),
      frames: new Map(),
      measurements: new Map(),
      sales: new Map(),
      audits: [],
    };
    transactionQueue = Promise.resolve();
    failAudit = false;
    beforeOrderRead = null;
    auditCalls = { insideTransaction: 0, outsideTransaction: 0 };
  }

  function matches(row, where = {}) {
    if (!row) return false;
    for (const [field, expected] of Object.entries(where)) {
      const actual = row[field];
      if (expected && typeof expected === 'object' && !Array.isArray(expected)) {
        if ('notIn' in expected && expected.notIn.includes(actual)) return false;
        if ('in' in expected && !expected.in.includes(actual)) return false;
        if ('not' in expected && actual === expected.not) return false;
      } else if (actual !== expected) {
        return false;
      }
    }
    return true;
  }

  function delegate(getState, insideTransaction = false) {
    const find = (collection, where) => {
      const row = [...getState()[collection].values()].find((candidate) => matches(candidate, where));
      return row ? structuredClone(row) : null;
    };
    const orderWithRelations = (row, include) => {
      if (!row || !include) return row;
      if (include.measurement) row.measurement = find('measurements', { id: row.measurementId });
      if (include.prescription) row.prescription = find('prescriptions', { id: row.prescriptionId });
      if (include.frame) row.frame = find('frames', { id: row.frameId });
      if (include.sale) row.sale = find('sales', { id: row.saleId });
      return row;
    };
    return {
      user: {
        findUnique: async ({ where }) => find('users', where),
      },
      customer: {
        findFirst: async ({ where }) => find('customers', where),
      },
      prescription: {
        findFirst: async ({ where }) => find('prescriptions', where),
      },
      frame: {
        findFirst: async ({ where }) => find('frames', where),
      },
      measurement: {
        findFirst: async ({ where }) => find('measurements', where),
      },
      sale: {
        findFirst: async ({ where }) => find('sales', where),
      },
      serviceOrder: {
        findFirst: async ({ where, include }) => {
          const result = find('orders', where);
          if (beforeOrderRead) await beforeOrderRead(where);
          return orderWithRelations(result, include);
        },
        findUnique: async ({ where, include }) => orderWithRelations(find('orders', where), include),
        updateMany: async ({ where, data }) => {
          const row = [...getState().orders.values()].find((candidate) => matches(candidate, where));
          if (!row) return { count: 0 };
          Object.assign(row, structuredClone(data));
          return { count: 1 };
        },
        create: async ({ data, include }) => {
          const row = {
            id: ID,
            archivedAt: null,
            deliveredAt: null,
            notes: null,
            ...Object.fromEntries(Object.entries(structuredClone(data)).filter(([, value]) => value !== undefined)),
          };
          getState().orders.set(row.id, row);
          return orderWithRelations(structuredClone(row), include);
        },
        update: async ({ where, data }) => {
          const row = getState().orders.get(where.id);
          if (!row) throw new Error('order_not_found');
          Object.assign(row, structuredClone(data));
          return structuredClone(row);
        },
        delete: async ({ where }) => {
          const row = getState().orders.get(where.id);
          if (!row) throw new Error('order_not_found');
          getState().orders.delete(where.id);
          return structuredClone(row);
        },
        deleteMany: async ({ where }) => {
          const row = [...getState().orders.values()].find((candidate) => matches(candidate, where));
          if (!row) return { count: 0 };
          getState().orders.delete(row.id);
          return { count: 1 };
        },
      },
      auditLog: {
        create: async ({ data }) => {
          auditCalls[insideTransaction ? 'insideTransaction' : 'outsideTransaction'] += 1;
          if (failAudit) throw new Error('audit_write_failed');
          getState().audits.push(structuredClone(data));
          return data;
        },
      },
    };
  }

  reset();
  const db = {
    ...delegate(() => state),
    async $transaction(callback) {
      let release;
      const next = new Promise((resolve) => { release = resolve; });
      const previous = transactionQueue;
      transactionQueue = next;
      await previous;
      const draft = structuredClone(state);
      try {
        const result = await callback(delegate(() => draft, true));
        state = draft;
        return result;
      } finally {
        release();
      }
    },
    reset,
    put(collection, row) { state[collection].set(row.id, structuredClone(row)); },
    snapshot() { return structuredClone(state); },
    auditCalls() { return { ...auditCalls }; },
    failNextAudits(value) { failAudit = value; },
    interceptOrderReads(callback) { beforeOrderRead = callback; },
  };
  return db;
}

const db = makeMemoryPrisma();
globalThis.__opticorePrisma = db;
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://unused:unused@127.0.0.1:1/unused';
process.env.REDIS_URL = 'redis://127.0.0.1:1';
process.env.JWT_SECRET = 'local-test-secret-never-used-outside-this-process';
process.env.COOKIE_SECRET = 'local-test-cookie-never-used-outside-this-process';

const [{ default: Fastify }, { default: cookie }, { prisma }, { serviceOrderRoutes }, { signSession }] =
  await Promise.all([
    import('fastify'),
    import('@fastify/cookie'),
    import('@opticore/database'),
    import('../src/routes/service-orders.ts'),
    import('../src/lib/jwt.ts'),
  ]);
assert.equal(prisma, db, 'the API must use only the in-memory Prisma adapter');

const ID = '00000000-0000-4000-8000-000000000001';
const USER_ID = '00000000-0000-4000-8000-000000000002';
const TENANT_A = '00000000-0000-4000-8000-000000000003';
const TENANT_B = '00000000-0000-4000-8000-000000000004';
const UNIT_A = '00000000-0000-4000-8000-000000000005';
const UNIT_B = '00000000-0000-4000-8000-000000000006';
const CUSTOMER_ID = '00000000-0000-4000-8000-000000000007';
const PRESCRIPTION_ID = '00000000-0000-4000-8000-000000000008';
const FRAME_ID = '00000000-0000-4000-8000-000000000009';
const SALE_ID = '00000000-0000-4000-8000-00000000000a';
const MEASUREMENT_ID = '00000000-0000-4000-8000-00000000000b';
const OTHER_MEASUREMENT_ID = '00000000-0000-4000-8000-00000000000c';
const DUE = '2026-10-15T12:00:00.000Z';

function user({ tenantId = TENANT_A, unitId = UNIT_A, permissions = ['serviceorder.manage', 'serviceorder.view', 'frame.view'] } = {}) {
  return {
    id: USER_ID,
    tenantId,
    isActive: true,
    memberships: [{ unitId, role: { permissions: permissions.map((code) => ({ permission: { code } })) } }],
  };
}

function order({ id = ID, tenantId = TENANT_A, unitId = UNIT_A, status = 'AGUARDANDO_LABORATORIO',
  workflow = 'MONTAGEM', expectedDate = new Date(DUE), archivedAt = null, source = 'FABRICACAO' } = {}) {
  return {
    id, tenantId, unitId, customerId: CUSTOMER_ID, status, workflow,
    expectedDate, archivedAt, source, deliveredAt: null, notes: null,
    frameId: FRAME_ID, measurementId: MEASUREMENT_ID,
  };
}

async function setup(t, { currentUser = user(), currentOrder = order() } = {}) {
  db.reset();
  db.put('users', currentUser);
  if (currentOrder) db.put('orders', currentOrder);
  const app = Fastify({ logger: false });
  await app.register(cookie);
  await app.register(serviceOrderRoutes);
  t.after(async () => { await app.close(); });
  const token = signSession({ sub: currentUser.id, tenantId: currentUser.tenantId });
  const request = (method, path, payload, authenticated = true) => app.inject({
    method,
    url: path,
    ...(payload === undefined ? {} : { payload }),
    ...(authenticated ? { headers: { cookie: `opticore_session=${token}` } } : {}),
  });
  const status = (next, id = ID, authenticated = true) =>
    request('PATCH', `/service-orders/${id}/status`, { status: next }, authenticated);
  return { app, request, status };
}

function expectOrderStatus(expected) {
  assert.equal(db.snapshot().orders.get(ID).status, expected);
}

test('MONTAGEM advances one stage at a time and audits each committed transition', async (t) => {
  const { status } = await setup(t);
  const stages = ['EM_MONTAGEM', 'CONFERENCIA', 'PRONTO_ENTREGA', 'ENTREGUE'];
  for (const next of stages) {
    const response = await status(next);
    assert.equal(response.statusCode, 200, response.body);
    expectOrderStatus(next);
    const snapshot = db.snapshot();
    assert.equal(snapshot.audits.length, stages.indexOf(next) + 1);
    assert.equal(snapshot.audits.at(-1).action, 'serviceorder.status_changed');
    assert.equal(snapshot.audits.at(-1).tenantId, TENANT_A);
    assert.equal(snapshot.audits.at(-1).unitId, UNIT_A);
    assert.equal(snapshot.audits.at(-1).metadata.to, next);
    assert.equal(snapshot.orders.get(ID).deliveredAt instanceof Date, next === 'ENTREGUE');
  }
  assert.deepEqual(db.snapshot().audits.map((audit) => audit.metadata.from),
    ['AGUARDANDO_LABORATORIO', 'EM_MONTAGEM', 'CONFERENCIA', 'PRONTO_ENTREGA']);
  assert.deepEqual(db.auditCalls(), { insideTransaction: 4, outsideTransaction: 0 });
});

test('MONTAGEM rejects a missing deadline, skipped stages and premature delivery without writes', async (t) => {
  const { status } = await setup(t, { currentOrder: order({ expectedDate: null }) });
  assert.equal((await status('EM_MONTAGEM')).json().error, 'prazo_nao_informado');
  assert.equal((await status('CONFERENCIA')).json().error, 'salto_de_etapa');
  assert.equal((await status('ENTREGUE')).json().error, 'entrega_antes_de_pronto');
  assert.equal((await status('FINALIZANDO')).json().error, 'estagio_invalido_para_fluxo');
  expectOrderStatus('AGUARDANDO_LABORATORIO');
  assert.equal(db.snapshot().audits.length, 0);
  db.put('orders', order());
  assert.equal((await status('EM_MONTAGEM')).statusCode, 200);
  const premature = await status('ENTREGUE');
  assert.equal(premature.statusCode, 400);
  assert.equal(premature.json().error, 'entrega_antes_de_pronto');
  expectOrderStatus('EM_MONTAGEM');
  assert.equal(db.snapshot().audits.length, 1);
});

test('cancellation is allowed from an active OS and is terminal', async (t) => {
  const { status, request } = await setup(t, { currentOrder: order({ expectedDate: null }) });
  const cancelled = await status('CANCELADA');
  assert.equal(cancelled.statusCode, 200, cancelled.body);
  expectOrderStatus('CANCELADA');
  assert.equal(db.snapshot().orders.get(ID).deliveredAt, null);
  assert.equal((await status('EM_MONTAGEM')).json().error, 'os_cancelada');
  assert.equal((await status('CANCELADA')).json().error, 'os_cancelada');
  assert.equal((await request('PATCH', `/service-orders/${ID}`, { notes: 'alteração indevida' })).json().error, 'os_terminal');
  assert.equal(db.snapshot().audits.length, 1);
  assert.deepEqual(db.snapshot().audits[0].metadata, {
    from: 'AGUARDANDO_LABORATORIO', to: 'CANCELADA', operationalChanges: {},
  });
});

test('delivered and archived OS cannot change status or operational fields', async (t) => {
  const { status, request } = await setup(t, { currentOrder: order({ status: 'ENTREGUE' }) });
  assert.equal((await status('CANCELADA')).json().error, 'os_entregue');
  assert.equal((await request('PATCH', `/service-orders/${ID}`, { laboratory: 'outro' })).json().error, 'os_terminal');
  assert.equal(db.snapshot().audits.length, 0);
  db.put('orders', order({ archivedAt: new Date() }));
  assert.equal((await status('EM_MONTAGEM')).json().error, 'os_arquivada');
  assert.equal((await request('PATCH', `/service-orders/${ID}`, { notes: 'outro' })).json().error, 'os_arquivada');
  expectOrderStatus('AGUARDANDO_LABORATORIO');
  assert.equal(db.snapshot().audits.length, 0);
});

test('tenant and unit authorization block access before any update or audit', async (t) => {
  const { status } = await setup(t, { currentOrder: order({ tenantId: TENANT_B }) });
  const otherTenant = await status('EM_MONTAGEM');
  assert.equal(otherTenant.statusCode, 404);
  assert.equal(otherTenant.json().error, 'nao_encontrado');
  db.put('orders', order({ unitId: UNIT_B }));
  const otherUnit = await status('EM_MONTAGEM');
  assert.equal(otherUnit.statusCode, 403);
  assert.equal(otherUnit.json().error, 'sem_permissao');
  const unauthenticated = await status('EM_MONTAGEM', ID, false);
  assert.equal(unauthenticated.statusCode, 401);
  assert.equal(unauthenticated.json().error, 'nao_autenticado');
  expectOrderStatus('AGUARDANDO_LABORATORIO');
  assert.equal(db.snapshot().audits.length, 0);
});

test('simultaneous transitions from the same status commit once and return one conflict', { timeout: 5000 }, async (t) => {
  const { status } = await setup(t);
  let reads = 0;
  let releaseReads;
  const bothRead = new Promise((resolve) => { releaseReads = resolve; });
  db.interceptOrderReads(async ({ id }) => {
    if (id !== ID) return;
    reads += 1;
    if (reads === 2) releaseReads();
    await bothRead;
  });
  const responses = await Promise.all([status('EM_MONTAGEM'), status('EM_MONTAGEM')]);
  assert.deepEqual(responses.map((response) => response.statusCode).sort(), [200, 409]);
  assert.equal(responses.find((response) => response.statusCode === 409).json().error, 'transicao_concorrente');
  expectOrderStatus('EM_MONTAGEM');
  assert.equal(db.snapshot().audits.length, 1);
  assert.equal(reads, 2);
  assert.deepEqual(db.auditCalls(), { insideTransaction: 1, outsideTransaction: 0 });
});

test('audit failure rolls back status and operational updates in their transaction', async (t) => {
  const { status, request } = await setup(t);
  db.failNextAudits(true);
  const failedStatus = await status('EM_MONTAGEM');
  assert.equal(failedStatus.statusCode, 500);
  expectOrderStatus('AGUARDANDO_LABORATORIO');
  assert.equal(db.snapshot().audits.length, 0);
  const failedEdit = await request('PATCH', `/service-orders/${ID}`, { notes: 'não pode persistir' });
  assert.equal(failedEdit.statusCode, 500);
  assert.equal(db.snapshot().orders.get(ID).notes, null);
  assert.equal(db.snapshot().audits.length, 0);
  assert.deepEqual(db.auditCalls(), { insideTransaction: 2, outsideTransaction: 0 });
  db.failNextAudits(false);
  assert.equal((await status('EM_MONTAGEM')).statusCode, 200);
  assert.equal(db.snapshot().audits.length, 1);
  assert.deepEqual(db.auditCalls(), { insideTransaction: 3, outsideTransaction: 0 });
});

test('terminal manufacturing sheets reject edit, archive and delete', async (t) => {
  const { request } = await setup(t, { currentOrder: order({ status: 'ENTREGUE' }) });
  const edit = await request('PATCH', `/service-orders/${ID}/manufacturing-sheet`, {
    prescriptionId: PRESCRIPTION_ID, frameId: FRAME_ID, measurementId: MEASUREMENT_ID,
  });
  const archive = await request('PATCH', `/service-orders/${ID}/manufacturing-sheet/archive`, { archived: true });
  const removal = await request('DELETE', `/service-orders/${ID}/manufacturing-sheet`);
  for (const response of [edit, archive, removal]) {
    assert.equal(response.statusCode, 409, response.body);
    assert.equal(response.json().error, 'os_terminal');
  }
  db.put('orders', order({ status: 'CANCELADA' }));
  for (const response of [
    await request('PATCH', `/service-orders/${ID}/manufacturing-sheet`, {
      prescriptionId: PRESCRIPTION_ID, frameId: FRAME_ID, measurementId: MEASUREMENT_ID,
    }),
    await request('PATCH', `/service-orders/${ID}/manufacturing-sheet/archive`, { archived: true }),
    await request('DELETE', `/service-orders/${ID}/manufacturing-sheet`),
  ]) {
    assert.equal(response.statusCode, 409, response.body);
    assert.equal(response.json().error, 'os_terminal');
  }
  assert.equal(db.snapshot().orders.size, 1);
  assert.equal(db.snapshot().audits.length, 0);
});

test('manufacturing sheet can be created, edited, archived, unarchived and deleted', async (t) => {
  const { request } = await setup(t, { currentOrder: null });
  db.put('customers', { id: CUSTOMER_ID, tenantId: TENANT_A, unitId: UNIT_A });
  db.put('prescriptions', { id: PRESCRIPTION_ID, tenantId: TENANT_A, customerId: CUSTOMER_ID });
  db.put('frames', { id: FRAME_ID, tenantId: TENANT_A, unitId: UNIT_A });
  db.put('measurements', { id: MEASUREMENT_ID, tenantId: TENANT_A, customerId: CUSTOMER_ID, frameId: FRAME_ID });
  db.put('measurements', { id: OTHER_MEASUREMENT_ID, tenantId: TENANT_A, customerId: CUSTOMER_ID, frameId: FRAME_ID });
  db.put('sales', { id: SALE_ID, tenantId: TENANT_A, unitId: UNIT_A, customerId: CUSTOMER_ID });

  const created = await request('POST', `/customers/${CUSTOMER_ID}/manufacturing-sheets`, {
    prescriptionId: PRESCRIPTION_ID, frameId: FRAME_ID, measurementId: MEASUREMENT_ID,
    expectedDate: DUE, notes: 'Primeira versão',
  });
  assert.equal(created.statusCode, 201, created.body);
  assert.equal(created.json().serviceOrder.id, ID);
  assert.equal(created.json().serviceOrder.measurement.id, MEASUREMENT_ID);
  let snapshot = db.snapshot();
  assert.equal(snapshot.orders.get(ID).workflow, 'MONTAGEM');
  assert.equal(snapshot.orders.get(ID).source, 'FABRICACAO');
  assert.equal(snapshot.orders.get(ID).status, 'AGUARDANDO_LABORATORIO');
  assert.equal(snapshot.orders.get(ID).unitId, UNIT_A);
  assert.equal(snapshot.orders.get(ID).measurementId, MEASUREMENT_ID);
  assert.equal(snapshot.orders.get(ID).saleId, undefined);
  assert.equal(snapshot.orders.get(ID).expectedDate.toISOString(), DUE);
  assert.deepEqual(snapshot.audits.map((audit) => audit.action), ['manufacturing_sheet.created']);

  const edited = await request('PATCH', `/service-orders/${ID}/manufacturing-sheet`, {
    prescriptionId: PRESCRIPTION_ID, frameId: FRAME_ID, measurementId: OTHER_MEASUREMENT_ID,
    saleId: SALE_ID, notes: 'Ajuste da lente',
  });
  assert.equal(edited.statusCode, 200, edited.body);
  assert.equal(edited.json().serviceOrder.measurement.id, OTHER_MEASUREMENT_ID);
  snapshot = db.snapshot();
  assert.equal(snapshot.orders.get(ID).saleId, SALE_ID);
  assert.equal(snapshot.orders.get(ID).measurementId, OTHER_MEASUREMENT_ID);
  assert.equal(snapshot.orders.get(ID).notes, 'Ajuste da lente');
  assert.equal(snapshot.orders.get(ID).expectedDate.toISOString(), DUE);
  assert.deepEqual(snapshot.audits.map((audit) => audit.action),
    ['manufacturing_sheet.created', 'manufacturing_sheet.updated']);

  const archivePath = `/service-orders/${ID}/manufacturing-sheet/archive`;
  const archived = await request('PATCH', archivePath, { archived: true });
  assert.equal(archived.statusCode, 200, archived.body);
  assert.ok(db.snapshot().orders.get(ID).archivedAt instanceof Date);
  const editArchived = await request('PATCH', `/service-orders/${ID}/manufacturing-sheet`, {
    prescriptionId: PRESCRIPTION_ID, frameId: FRAME_ID, measurementId: MEASUREMENT_ID,
  });
  assert.equal(editArchived.statusCode, 409);
  assert.equal(editArchived.json().error, 'os_arquivada');

  const unarchived = await request('PATCH', archivePath, { archived: false });
  assert.equal(unarchived.statusCode, 200, unarchived.body);
  snapshot = db.snapshot();
  assert.equal(snapshot.orders.get(ID).archivedAt, null);
  assert.deepEqual(snapshot.audits.map((audit) => audit.action), [
    'manufacturing_sheet.created',
    'manufacturing_sheet.updated',
    'manufacturing_sheet.archived',
    'manufacturing_sheet.unarchived',
  ]);

  const removed = await request('DELETE', `/service-orders/${ID}/manufacturing-sheet`);
  assert.equal(removed.statusCode, 200, removed.body);
  assert.deepEqual(removed.json(), { deleted: true });
  snapshot = db.snapshot();
  assert.equal(snapshot.orders.has(ID), false);
  assert.equal(snapshot.customers.has(CUSTOMER_ID), true);
  assert.equal(snapshot.prescriptions.has(PRESCRIPTION_ID), true);
  assert.equal(snapshot.frames.has(FRAME_ID), true);
  assert.equal(snapshot.sales.has(SALE_ID), true);
  assert.equal(snapshot.measurements.has(MEASUREMENT_ID), true);
  assert.equal(snapshot.measurements.has(OTHER_MEASUREMENT_ID), true);
  assert.deepEqual(snapshot.audits.map((audit) => audit.action), [
    'manufacturing_sheet.created',
    'manufacturing_sheet.updated',
    'manufacturing_sheet.archived',
    'manufacturing_sheet.unarchived',
    'manufacturing_sheet.deleted',
  ]);
  assert.equal(snapshot.audits.at(-1).entityId, ID);
  assert.equal(snapshot.audits.at(-1).metadata.customerId, CUSTOMER_ID);
  assert.deepEqual(db.auditCalls(), { insideTransaction: 5, outsideTransaction: 0 });
  const missing = await request('GET', `/service-orders/${ID}`);
  assert.equal(missing.statusCode, 404);
});

test('manufacturing sheet rejects a frame or optional sale from another unit', async (t) => {
  const currentUser = user();
  currentUser.memberships.push({
    unitId: UNIT_B,
    role: { permissions: [{ permission: { code: 'frame.view' } }] },
  });
  const { request } = await setup(t, { currentUser, currentOrder: null });
  db.put('customers', { id: CUSTOMER_ID, tenantId: TENANT_A, unitId: UNIT_A });
  db.put('prescriptions', { id: PRESCRIPTION_ID, tenantId: TENANT_A, customerId: CUSTOMER_ID });
  db.put('frames', { id: FRAME_ID, tenantId: TENANT_A, unitId: UNIT_B });
  db.put('measurements', { id: MEASUREMENT_ID, tenantId: TENANT_A, customerId: CUSTOMER_ID, frameId: FRAME_ID });
  const path = `/customers/${CUSTOMER_ID}/manufacturing-sheets`;
  const payload = { prescriptionId: PRESCRIPTION_ID, frameId: FRAME_ID, measurementId: MEASUREMENT_ID, expectedDate: DUE };
  const wrongFrame = await request('POST', path, payload);
  assert.equal(wrongFrame.statusCode, 400, wrongFrame.body);
  assert.equal(wrongFrame.json().error, 'unidade_incompativel');
  db.put('frames', { id: FRAME_ID, tenantId: TENANT_A, unitId: UNIT_A });
  db.put('sales', { id: SALE_ID, tenantId: TENANT_A, unitId: UNIT_B, customerId: CUSTOMER_ID });
  const wrongSale = await request('POST', path, { ...payload, saleId: SALE_ID });
  assert.equal(wrongSale.statusCode, 400, wrongSale.body);
  assert.equal(wrongSale.json().error, 'unidade_incompativel');
  db.put('orders', order());
  db.put('frames', { id: FRAME_ID, tenantId: TENANT_A, unitId: UNIT_B });
  const updatePath = `/service-orders/${ID}/manufacturing-sheet`;
  const updateFrame = await request('PATCH', updatePath, payload);
  assert.equal(updateFrame.statusCode, 400, updateFrame.body);
  assert.equal(updateFrame.json().error, 'unidade_incompativel');
  db.put('frames', { id: FRAME_ID, tenantId: TENANT_A, unitId: UNIT_A });
  const updateSale = await request('PATCH', updatePath, { ...payload, saleId: SALE_ID });
  assert.equal(updateSale.statusCode, 400, updateSale.body);
  assert.equal(updateSale.json().error, 'unidade_incompativel');
  assert.equal(db.snapshot().orders.size, 1);
  expectOrderStatus('AGUARDANDO_LABORATORIO');
  assert.equal(db.snapshot().audits.length, 0);
});

test('manufacturing sheet requires a measurement from the same tenant, customer and frame', async (t) => {
  const { request } = await setup(t, { currentOrder: null });
  db.put('customers', { id: CUSTOMER_ID, tenantId: TENANT_A, unitId: UNIT_A });
  db.put('prescriptions', { id: PRESCRIPTION_ID, tenantId: TENANT_A, customerId: CUSTOMER_ID });
  db.put('frames', { id: FRAME_ID, tenantId: TENANT_A, unitId: UNIT_A });
  const path = `/customers/${CUSTOMER_ID}/manufacturing-sheets`;
  const payload = { prescriptionId: PRESCRIPTION_ID, frameId: FRAME_ID, measurementId: MEASUREMENT_ID, expectedDate: DUE };

  const missingId = await request('POST', path, { prescriptionId: PRESCRIPTION_ID, frameId: FRAME_ID, expectedDate: DUE });
  assert.equal(missingId.statusCode, 400);
  assert.equal(missingId.json().error, 'dados_invalidos');
  const unknown = await request('POST', path, payload);
  assert.equal(unknown.statusCode, 400);
  assert.equal(unknown.json().error, 'medida_invalida');

  for (const [measurement, error] of [
    [{ id: MEASUREMENT_ID, tenantId: TENANT_B, customerId: CUSTOMER_ID, frameId: FRAME_ID }, 'medida_invalida'],
    [{ id: MEASUREMENT_ID, tenantId: TENANT_A, customerId: UNIT_B, frameId: FRAME_ID }, 'medida_invalida'],
    [{ id: MEASUREMENT_ID, tenantId: TENANT_A, customerId: CUSTOMER_ID, frameId: UNIT_B }, 'medida_armacao_incompativel'],
  ]) {
    db.put('measurements', measurement);
    const result = await request('POST', path, payload);
    assert.equal(result.statusCode, 400, result.body);
    assert.equal(result.json().error, error);
  }

  db.put('orders', order());
  const editPath = `/service-orders/${ID}/manufacturing-sheet`;
  for (const [measurement, error] of [
    [{ id: MEASUREMENT_ID, tenantId: TENANT_B, customerId: CUSTOMER_ID, frameId: FRAME_ID }, 'medida_invalida'],
    [{ id: MEASUREMENT_ID, tenantId: TENANT_A, customerId: UNIT_B, frameId: FRAME_ID }, 'medida_invalida'],
    [{ id: MEASUREMENT_ID, tenantId: TENANT_A, customerId: CUSTOMER_ID, frameId: UNIT_B }, 'medida_armacao_incompativel'],
  ]) {
    db.put('measurements', measurement);
    const result = await request('PATCH', editPath, payload);
    assert.equal(result.statusCode, 400, result.body);
    assert.equal(result.json().error, error);
  }
  assert.equal(db.snapshot().orders.size, 1);
  assert.equal(db.snapshot().audits.length, 0);
});

test('audit failure rolls back every manufacturing sheet write', async (t) => {
  const { request } = await setup(t, { currentOrder: null });
  db.put('customers', { id: CUSTOMER_ID, tenantId: TENANT_A, unitId: UNIT_A });
  db.put('prescriptions', { id: PRESCRIPTION_ID, tenantId: TENANT_A, customerId: CUSTOMER_ID });
  db.put('frames', { id: FRAME_ID, tenantId: TENANT_A, unitId: UNIT_A });
  db.put('measurements', { id: MEASUREMENT_ID, tenantId: TENANT_A, customerId: CUSTOMER_ID, frameId: FRAME_ID });
  const payload = { prescriptionId: PRESCRIPTION_ID, frameId: FRAME_ID, measurementId: MEASUREMENT_ID, expectedDate: DUE };
  const createPath = `/customers/${CUSTOMER_ID}/manufacturing-sheets`;
  const editPath = `/service-orders/${ID}/manufacturing-sheet`;
  const archivePath = `${editPath}/archive`;

  db.failNextAudits(true);
  assert.equal((await request('POST', createPath, payload)).statusCode, 500);
  assert.equal(db.snapshot().orders.size, 0);
  assert.equal(db.snapshot().audits.length, 0);

  db.failNextAudits(false);
  assert.equal((await request('POST', createPath, payload)).statusCode, 201);
  assert.equal(db.snapshot().audits.length, 1);
  db.failNextAudits(true);
  assert.equal((await request('PATCH', editPath, { ...payload, notes: 'não persistir' })).statusCode, 500);
  assert.equal(db.snapshot().orders.get(ID).notes, null);
  assert.equal((await request('PATCH', archivePath, { archived: true })).statusCode, 500);
  assert.equal(db.snapshot().orders.get(ID).archivedAt, null);

  db.failNextAudits(false);
  assert.equal((await request('PATCH', archivePath, { archived: true })).statusCode, 200);
  db.failNextAudits(true);
  assert.equal((await request('PATCH', archivePath, { archived: false })).statusCode, 500);
  assert.ok(db.snapshot().orders.get(ID).archivedAt instanceof Date);

  db.failNextAudits(false);
  assert.equal((await request('PATCH', archivePath, { archived: false })).statusCode, 200);
  db.failNextAudits(true);
  assert.equal((await request('DELETE', editPath)).statusCode, 500);
  assert.equal(db.snapshot().orders.has(ID), true);
  assert.deepEqual(db.snapshot().audits.map((audit) => audit.action), [
    'manufacturing_sheet.created', 'manufacturing_sheet.archived', 'manufacturing_sheet.unarchived',
  ]);
  assert.deepEqual(db.auditCalls(), { insideTransaction: 8, outsideTransaction: 0 });
});

test('terminal change between read and edit, archive or delete returns 409 without writing', async (t) => {
  const { request } = await setup(t);
  db.put('prescriptions', { id: PRESCRIPTION_ID, tenantId: TENANT_A, customerId: CUSTOMER_ID });
  db.put('frames', { id: FRAME_ID, tenantId: TENANT_A, unitId: UNIT_A });
  db.put('measurements', { id: MEASUREMENT_ID, tenantId: TENANT_A, customerId: CUSTOMER_ID, frameId: FRAME_ID });
  const path = `/service-orders/${ID}/manufacturing-sheet`;
  for (const [method, url, payload] of [
    ['PATCH', path, { prescriptionId: PRESCRIPTION_ID, frameId: FRAME_ID, measurementId: MEASUREMENT_ID, notes: 'corrida' }],
    ['PATCH', `${path}/archive`, { archived: true }],
    ['DELETE', path, undefined],
  ]) {
    db.put('orders', order());
    let changed = false;
    db.interceptOrderReads(async (where) => {
      if (!changed && where.id === ID && where.source === 'FABRICACAO') {
        db.put('orders', order({ status: 'ENTREGUE' }));
        changed = true;
      }
    });
    const result = await request(method, url, payload);
    db.interceptOrderReads(null);
    assert.equal(changed, true);
    assert.equal(result.statusCode, 409, result.body);
    assert.equal(result.json().error, 'atualizacao_concorrente');
    assert.equal(db.snapshot().orders.get(ID).status, 'ENTREGUE');
    assert.equal(db.snapshot().orders.get(ID).notes, null);
    assert.equal(db.snapshot().orders.has(ID), true);
    assert.equal(db.snapshot().audits.length, 0);
  }
});

test('conditional writes also reject archive, source and tenant changes after the initial read', async (t) => {
  const { request } = await setup(t);
  db.put('prescriptions', { id: PRESCRIPTION_ID, tenantId: TENANT_A, customerId: CUSTOMER_ID });
  db.put('frames', { id: FRAME_ID, tenantId: TENANT_A, unitId: UNIT_A });
  db.put('measurements', { id: MEASUREMENT_ID, tenantId: TENANT_A, customerId: CUSTOMER_ID, frameId: FRAME_ID });
  const path = `/service-orders/${ID}/manufacturing-sheet`;
  for (const [method, url, payload, changedOrder] of [
    ['PATCH', path, { prescriptionId: PRESCRIPTION_ID, frameId: FRAME_ID, measurementId: MEASUREMENT_ID }, order({ archivedAt: new Date() })],
    ['PATCH', `${path}/archive`, { archived: true }, order({ source: 'NATIVE' })],
    ['DELETE', path, undefined, order({ tenantId: TENANT_B })],
  ]) {
    db.put('orders', order());
    let changed = false;
    db.interceptOrderReads(async (where) => {
      if (!changed && where.id === ID && where.source === 'FABRICACAO') {
        db.put('orders', changedOrder);
        changed = true;
      }
    });
    const result = await request(method, url, payload);
    db.interceptOrderReads(null);
    assert.equal(changed, true);
    assert.equal(result.statusCode, 409, result.body);
    assert.equal(result.json().error, 'atualizacao_concorrente');
    assert.deepEqual(db.snapshot().orders.get(ID), changedOrder);
    assert.equal(db.snapshot().audits.length, 0);
  }
});
