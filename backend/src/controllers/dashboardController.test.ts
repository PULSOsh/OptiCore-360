import assert from 'node:assert/strict';
import test from 'node:test';

import type { Request, Response } from 'express';

import {
  createDashboardController,
  fortalezaRanges,
  summarizeSellerOrders,
  type DashboardDependencies,
  type DashboardOrder,
  type DashboardOrderFilter,
} from './dashboardController';

const NOW = new Date('2026-07-13T15:00:00Z');

function order(overrides: Partial<DashboardOrder> = {}): DashboardOrder {
  return {
    date: new Date('2026-07-10T14:00:00Z'),
    sellerName: 'Ana Silva',
    status: 'CONFIRMED',
    totalCents: 10000,
    value: 100,
    ...overrides,
  };
}

test('dashboard: calcula o mês de Fortaleza sem dividir por zero', () => {
  const result = summarizeSellerOrders([], 0, NOW);

  assert.equal(result.goal, null);
  assert.equal(result.sales.ticketAverageCents, 0);
});

test('dashboard: considera apenas pedidos elegíveis do vendedor no mês', () => {
  const result = summarizeSellerOrders(
    [
      order({ totalCents: 10000, status: 'CONFIRMED' }),
      order({ totalCents: 20000, status: 'IN_PRODUCTION' }),
      order({ totalCents: 30000, status: 'READY' }),
      order({ totalCents: 40000, status: 'DELIVERED' }),
      order({ totalCents: 50000, status: 'PENDING' }),
      order({ totalCents: undefined, value: 123.45, status: 'CONFIRMED' }),
      order({ date: new Date('2026-06-30T03:00:00Z'), totalCents: 90000 }),
    ],
    1000,
    NOW,
  );

  assert.deepEqual(result.sales, {
    monthlyCents: 112345,
    todayCents: 0,
    ticketAverageCents: 22469,
    commissionCents: 11235,
    eligibleOrderCount: 5,
  });
});

test('dashboard: gera limites diário e mensal exclusivos em America/Fortaleza', () => {
  const ranges = fortalezaRanges(NOW);

  assert.equal(ranges.todayStart.toISOString(), '2026-07-13T03:00:00.000Z');
  assert.equal(ranges.tomorrowStart.toISOString(), '2026-07-14T03:00:00.000Z');
  assert.equal(ranges.monthStart.toISOString(), '2026-07-01T03:00:00.000Z');
  assert.equal(ranges.nextMonthStart.toISOString(), '2026-08-01T03:00:00.000Z');
});

interface ResponseCapture {
  body: unknown;
  statusCode: number;
}

function responseCapture(): [Response, ResponseCapture] {
  const capture: ResponseCapture = { body: undefined, statusCode: 200 };
  const response = {
    status(code: number) {
      capture.statusCode = code;
      return response;
    },
    json(body: unknown) {
      capture.body = body;
      return response;
    },
  };

  return [response as unknown as Response, capture];
}

function dependencies(overrides: Partial<DashboardDependencies> = {}): DashboardDependencies {
  return {
    listOrders: async () => [order()],
    findUserById: async () => ({ id: 'consultant-1', name: 'Ana Silva', role: 'CONSULTANT', commissionRateBasisPoints: 1000 }),
    findSalesGoal: async () => ({ targetCents: 20000 }),
    ...overrides,
  };
}

test('dashboard: sem query preserva a resposta agregada legada', async () => {
  const controller = createDashboardController(dependencies(), () => NOW);
  const [response, capture] = responseCapture();

  await controller({ query: {} } as unknown as Request, response);

  const body = capture.body as { goals: unknown; orders: DashboardOrder[] };
  assert.equal(capture.statusCode, 200);
  assert.ok(body.goals);
  assert.deepEqual(body.orders, [order()]);
});

test('dashboard: consultantId retorna o contrato personalizado', async () => {
  let receivedOrderFilter: DashboardOrderFilter | undefined;
  const controller = createDashboardController(
    dependencies({ listOrders: async (filter) => {
      receivedOrderFilter = filter;
      return [order()];
    } }),
    () => NOW,
  );
  const [response, capture] = responseCapture();

  await controller({ query: { consultantId: 'consultant-1' } } as unknown as Request, response);

  assert.deepEqual(capture.body, {
    user: { id: 'consultant-1', name: 'Ana Silva', role: 'CONSULTANT' },
    sales: {
      monthlyCents: 10000,
      todayCents: 0,
      ticketAverageCents: 10000,
      commissionCents: 1000,
      eligibleOrderCount: 1,
    },
    goal: { monthlyTargetCents: 20000, progressPercent: 50 },
  });
  assert.deepEqual(receivedOrderFilter, {
    sellerName: 'Ana Silva',
    status: { in: ['CONFIRMED', 'IN_PRODUCTION', 'READY', 'DELIVERED'] },
    date: { gte: new Date('2026-07-01T03:00:00.000Z'), lt: new Date('2026-08-01T03:00:00.000Z') },
    deletedAt: null,
  });
});

test('dashboard: consultantId inválido retorna 400', async () => {
  let listOrdersCalled = false;
  const controller = createDashboardController(
    dependencies({ listOrders: async () => {
      listOrdersCalled = true;
      return [];
    } }),
    () => NOW,
  );
  const [response, capture] = responseCapture();

  await controller({ query: { consultantId: ['consultant-1'] } } as unknown as Request, response);

  assert.equal(capture.statusCode, 400);
  assert.deepEqual(capture.body, { error: 'consultantId inválido' });
  assert.equal(listOrdersCalled, false);
});
