import assert from 'node:assert/strict';
import test from 'node:test';

import { createLoginThrottle, loginThrottleKey, MemoryLoginThrottleStore } from './auth.throttle';

test('login throttle keys attempts by IP plus normalized e-mail', () => {
  assert.equal(loginThrottleKey('203.0.113.5', ' Member@Example.test '), '203.0.113.5:member@example.test');
});

test('login throttle escalates repeated attempts with an injected store', async () => {
  const store = new MemoryLoginThrottleStore();
  const throttle = createLoginThrottle(store);
  let blocked = 0;
  for (let attempt = 0; attempt < 7; attempt += 1) {
    await new Promise<void>((resolve) => throttle({ body: { email: 'member@example.test' }, ip: '203.0.113.5' } as never, { json: () => { blocked += 1; resolve(); }, set: () => undefined, status: () => ({ json: () => { blocked += 1; resolve(); } }) } as never, () => resolve()));
  }
  assert.equal(blocked, 2);
});
