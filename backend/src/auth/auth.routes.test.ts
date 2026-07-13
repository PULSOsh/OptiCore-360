import assert from 'node:assert/strict';
import test from 'node:test';

import { requireCsrf, requireRole } from './auth.middleware';

interface ResponseCapture {
  body: unknown;
  statusCode: number;
}

function responseCapture(): { response: { json: (value: unknown) => void; status: (status: number) => { json: (value: unknown) => void } }; capture: ResponseCapture } {
  const capture: ResponseCapture = { body: null, statusCode: 200 };
  return { capture, response: { json: (value) => { capture.body = value; }, status: (status) => { capture.statusCode = status; return { json: (value) => { capture.body = value; } }; } } };
}

test('auth CSRF blocks state changes without the matching signed token', () => {
  const { capture, response } = responseCapture();
  let continued = false;
  requireCsrf({ method: 'POST', signedCookies: { opticore_csrf: 'server-token' }, get: () => undefined } as never, response as never, () => { continued = true; });
  assert.equal(continued, false);
  assert.equal(capture.statusCode, 403);
});

test('auth role middleware blocks vendedor from administração', () => {
  const { capture, response } = responseCapture();
  let continued = false;
  requireRole('ADMIN')({ auth: { email: 'seller@example.test', id: 'seller', mustChangePassword: false, name: 'Seller', role: 'CONSULTANT' } } as never, response as never, () => { continued = true; });
  assert.equal(continued, false);
  assert.equal(capture.statusCode, 403);
});

test('auth role middleware permits administrador', () => {
  const { response } = responseCapture();
  let continued = false;
  requireRole('ADMIN')({ auth: { email: 'admin@example.test', id: 'admin', mustChangePassword: false, name: 'Admin', role: 'ADMIN' } } as never, response as never, () => { continued = true; });
  assert.equal(continued, true);
});
