import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';

import request from 'supertest';

import { createApp } from '../app';
import { prisma } from '../prisma';
import { AuthService } from './auth.service';
import { MemoryLoginThrottleStore } from './auth.throttle';

const auth = new AuthService();

async function createUser(prefix: string, mustChangePassword: boolean): Promise<{ email: string; id: string }> {
  const email = `${prefix}-${randomUUID()}@example.test`;
  const store = await prisma.store.create({ data: { name: `Store ${prefix}` } });
  const user = await prisma.systemUser.create({
    data: {
      emailNormalized: email,
      mustChangePassword,
      name: prefix,
      passwordHash: await auth.hashPassword('InitialPassword1!'),
      storeMembers: {
        create: { storeId: store.id, role: 'ADMIN' },
      },
    },
  });
  return { email, id: user.id };
}

async function removeUser(id: string): Promise<void> { await prisma.systemUser.delete({ where: { id } }); }

async function deliveryServer(): Promise<{ close: () => Promise<void>; endpoint: string; received: () => { email: string; token: string } | null }> {
  let payload: { email: string; token: string } | null = null;
  const server: Server = createServer((incoming, outgoing) => {
    let body = '';
    incoming.on('data', (chunk: Buffer) => { body += chunk.toString('utf8'); });
    incoming.on('end', () => { payload = JSON.parse(body) as { email: string; token: string }; outgoing.statusCode = 204; outgoing.end(); });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as AddressInfo | null;
  if (address === null) throw new Error('Delivery server did not bind.');
  return { close: async () => new Promise<void>((resolve, reject) => server.close((error) => error === undefined ? resolve() : reject(error))), endpoint: `http://127.0.0.1:${address.port}/deliver`, received: () => payload };
}

test('HTTP: temporary-password session cannot operate before CSRF password change, then can operate', { concurrency: false }, async () => {
  const user = await createUser('temporary', true);
  try {
    const agent = request.agent(createApp());
    const login = await agent.post('/api/auth/login').send({ email: user.email, password: 'InitialPassword1!' }).expect(200);
    await agent.get('/api/dashboard').expect(403);
    await agent.post('/api/auth/change-password').set('x-csrf-token', login.body.csrfToken as string).send({ password: 'ReplacementPassword1!' }).expect(200);
    await agent.get('/api/dashboard').expect(200);
  } finally { await removeUser(user.id); }
});

test('HTTP: reset uses opaque hash, expires, is one-use, and rotates sessions', { concurrency: false }, async () => {
  const user = await createUser('reset', false);
  const delivery = await deliveryServer();
  const priorEndpoint = process.env.PASSWORD_RESET_DELIVERY_URL;
  process.env.PASSWORD_RESET_DELIVERY_URL = delivery.endpoint;
  try {
    const app = request(createApp());
    await auth.createSession(user.id, new Date(Date.now() + 60_000));
    const generic = await app.post('/api/auth/password-reset').send({ email: user.email }).expect(202);
    assert.equal(Object.hasOwn(generic.body as object, 'token'), false);
    const firstPayload = delivery.received();
    if (firstPayload === null) throw new Error('Delivery did not receive the reset token.');
    const firstReset = await prisma.passwordResetToken.findUnique({ where: { tokenHash: createHash('sha256').update(firstPayload.token).digest('hex') } });
    if (firstReset === null) throw new Error('Reset record was not created.');
    assert.notEqual(firstReset.tokenHash, firstPayload.token);
    await prisma.passwordResetToken.update({ where: { id: firstReset.id }, data: { expiresAt: new Date(Date.now() - 1) } });
    await app.post('/api/auth/password-reset/consume').send({ password: 'ReplacementPassword1!', token: firstPayload.token }).expect(400);

    await app.post('/api/auth/password-reset').send({ email: user.email }).expect(202);
    const secondPayload = delivery.received();
    if (secondPayload === null) throw new Error('Second reset token was not delivered.');
    const attempts = await Promise.all([
      app.post('/api/auth/password-reset/consume').send({ password: 'ReplacementPassword1!', token: secondPayload.token }),
      app.post('/api/auth/password-reset/consume').send({ password: 'ReplacementPassword1!', token: secondPayload.token }),
    ]);
    assert.deepEqual(attempts.map((attempt) => attempt.status).sort(), [204, 400]);
    const updated = await prisma.systemUser.findUniqueOrThrow({ where: { id: user.id } });
    assert.equal(updated.mustChangePassword, false);
    if (updated.passwordHash === null) throw new Error('Password hash was not updated.');
    assert.equal(await auth.verifyPassword(updated.passwordHash, 'ReplacementPassword1!'), true);
    const sessions = await prisma.authSession.findMany({ where: { userId: user.id } });
    assert.equal(sessions.length, 1);
    assert.equal(sessions.every((session) => session.revokedAt !== null), true);
  } finally {
    if (priorEndpoint === undefined) delete process.env.PASSWORD_RESET_DELIVERY_URL; else process.env.PASSWORD_RESET_DELIVERY_URL = priorEndpoint;
    await delivery.close();
    await removeUser(user.id);
  }
});

test('HTTP: failed reset delivery consumes the issued token and keeps a generic response', { concurrency: false }, async () => {
  const user = await createUser('undeliverable', false);
  const priorEndpoint = process.env.PASSWORD_RESET_DELIVERY_URL;
  process.env.PASSWORD_RESET_DELIVERY_URL = 'http://127.0.0.1:9/unavailable';
  try {
    const response = await request(createApp()).post('/api/auth/password-reset').send({ email: user.email }).expect(202);
    assert.equal(Object.hasOwn(response.body as object, 'token'), false);
    const latest = await prisma.passwordResetToken.findFirstOrThrow({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } });
    assert.notEqual(latest.consumedAt, null);
  } finally {
    if (priorEndpoint === undefined) delete process.env.PASSWORD_RESET_DELIVERY_URL; else process.env.PASSWORD_RESET_DELIVERY_URL = priorEndpoint;
    await removeUser(user.id);
  }
});

test('HTTP: reset delivery rejects redirects and invalidates the token before an unallowlisted target can receive it', { concurrency: false }, async () => {
  const user = await createUser('redirected-reset', false);
  const priorEnvironment = { allowedHosts: process.env.PASSWORD_RESET_DELIVERY_ALLOWED_HOSTS, cookieSecret: process.env.COOKIE_SECRET, corsOrigin: process.env.CORS_ORIGIN, deliveryToken: process.env.PASSWORD_RESET_DELIVERY_TOKEN, endpoint: process.env.PASSWORD_RESET_DELIVERY_URL, nodeEnv: process.env.NODE_ENV };
  const originalFetch = globalThis.fetch;
  let fetchOptions: RequestInit | undefined;
  process.env.NODE_ENV = 'production';
  process.env.CORS_ORIGIN = 'https://app.example.test';
  process.env.COOKIE_SECRET = 'test-only-cookie-configuration';
  process.env.PASSWORD_RESET_DELIVERY_URL = 'https://delivery.example.test/reset';
  process.env.PASSWORD_RESET_DELIVERY_ALLOWED_HOSTS = 'delivery.example.test';
  process.env.PASSWORD_RESET_DELIVERY_TOKEN = 'test-only-delivery-configuration';
  globalThis.fetch = async (_input, init) => { fetchOptions = init; throw new TypeError('redirect to https://unallowlisted.example.test refused'); };
  try {
    await request(createApp({ loginThrottleStore: new MemoryLoginThrottleStore() })).post('/api/auth/password-reset').send({ email: user.email }).expect(202);
    assert.equal(fetchOptions?.redirect, 'error');
    assert.equal(fetchOptions?.headers instanceof Headers ? fetchOptions.headers.get('authorization') : (fetchOptions?.headers as Record<string, string>).authorization, 'Bearer test-only-delivery-configuration');
    const latest = await prisma.passwordResetToken.findFirstOrThrow({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } });
    assert.notEqual(latest.consumedAt, null);
  } finally {
    globalThis.fetch = originalFetch;
    if (priorEnvironment.nodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = priorEnvironment.nodeEnv;
    if (priorEnvironment.corsOrigin === undefined) delete process.env.CORS_ORIGIN; else process.env.CORS_ORIGIN = priorEnvironment.corsOrigin;
    if (priorEnvironment.cookieSecret === undefined) delete process.env.COOKIE_SECRET; else process.env.COOKIE_SECRET = priorEnvironment.cookieSecret;
    if (priorEnvironment.endpoint === undefined) delete process.env.PASSWORD_RESET_DELIVERY_URL; else process.env.PASSWORD_RESET_DELIVERY_URL = priorEnvironment.endpoint;
    if (priorEnvironment.allowedHosts === undefined) delete process.env.PASSWORD_RESET_DELIVERY_ALLOWED_HOSTS; else process.env.PASSWORD_RESET_DELIVERY_ALLOWED_HOSTS = priorEnvironment.allowedHosts;
    if (priorEnvironment.deliveryToken === undefined) delete process.env.PASSWORD_RESET_DELIVERY_TOKEN; else process.env.PASSWORD_RESET_DELIVERY_TOKEN = priorEnvironment.deliveryToken;
    await removeUser(user.id);
  }
});

test('production createApp requires a shared throttle store and accepts an injected implementation', { concurrency: false }, () => {
  const priorEnvironment = { cookieSecret: process.env.COOKIE_SECRET, corsOrigin: process.env.CORS_ORIGIN, nodeEnv: process.env.NODE_ENV };
  process.env.NODE_ENV = 'production';
  process.env.CORS_ORIGIN = 'https://app.example.test';
  process.env.COOKIE_SECRET = 'test-only-cookie-configuration';
  try {
    assert.throws(() => createApp(), /shared LOGIN_THROTTLE_STORE/);
    assert.doesNotThrow(() => createApp({ loginThrottleStore: new MemoryLoginThrottleStore() }));
  } finally {
    if (priorEnvironment.nodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = priorEnvironment.nodeEnv;
    if (priorEnvironment.corsOrigin === undefined) delete process.env.CORS_ORIGIN; else process.env.CORS_ORIGIN = priorEnvironment.corsOrigin;
    if (priorEnvironment.cookieSecret === undefined) delete process.env.COOKIE_SECRET; else process.env.COOKIE_SECRET = priorEnvironment.cookieSecret;
  }
});
