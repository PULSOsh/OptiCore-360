import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';

import request from 'supertest';

import { createApp } from '../app';
import { AuthService } from '../auth/auth.service';
import { prisma } from '../prisma';

const auth = new AuthService();

interface AuthenticatedAdmin { csrfToken: string; id: string; agent: ReturnType<typeof request.agent>; }

async function authenticatedAdmin(): Promise<AuthenticatedAdmin> {
  const email = `team-admin-${randomUUID()}@example.test`;
  const store = await prisma.store.create({ data: { name: `Store Admin` } });
  const user = await prisma.systemUser.create({
    data: {
      emailNormalized: email,
      name: 'Team Admin',
      passwordHash: await auth.hashPassword('InitialPassword1!'),
      role: 'ADMIN',
      storeMembers: {
        create: { storeId: store.id, role: 'ADMIN' },
      },
    },
  });
  const agent = request.agent(createApp());
  const login = await agent.post('/api/auth/login').send({ email, password: 'InitialPassword1!' }).expect(200);
  return { agent, csrfToken: login.body.csrfToken as string, id: user.id };
}

async function removeUsers(ids: readonly string[]): Promise<void> { await prisma.systemUser.deleteMany({ where: { id: { in: [...ids] } } }); }

test('HTTP: team member responses expose only the safe public DTO', { concurrency: false }, async () => {
  const admin = await authenticatedAdmin();
  let memberId: string | null = null;
  try {
    const created = await admin.agent.post('/api/team/users').set('x-csrf-token', admin.csrfToken).send({ commissionRateBasisPoints: 250, email: `seller-${randomUUID()}@example.test`, name: 'Safe Seller', role: 'CONSULTANT' }).expect(201);
    memberId = created.body.id as string;
    for (const responseBody of [created.body, (await admin.agent.get('/api/team/users').expect(200)).body[0]]) {
      assert.equal(Object.hasOwn(responseBody as object, 'passwordHash'), false);
      assert.equal(Object.hasOwn(responseBody as object, 'passwordResetTokens'), false);
      assert.equal(Object.hasOwn(responseBody as object, 'sessions'), false);
      assert.equal(Object.hasOwn(responseBody as object, 'isSystemAdmin'), false);
    }
  } finally { await removeUsers([admin.id, ...(memberId === null ? [] : [memberId])]); }
});

test('HTTP: team preserves an absent discount limit and explicit zero distinctly', { concurrency: false }, async () => {
  const admin = await authenticatedAdmin();
  let unsetId: string | null = null; let zeroId: string | null = null;
  try {
    const unset = await admin.agent.post('/api/team/users').set('x-csrf-token', admin.csrfToken).send({ email: `unset-${randomUUID()}@example.test`, name: 'Unset limit', role: 'CONSULTANT' }).expect(201);
    const zero = await admin.agent.post('/api/team/users').set('x-csrf-token', admin.csrfToken).send({ discountLimitBasisPoints: 0, email: `zero-${randomUUID()}@example.test`, name: 'Zero limit', role: 'CONSULTANT' }).expect(201);
    unsetId = unset.body.id as string; zeroId = zero.body.id as string;
    assert.equal(unset.body.discountLimitBasisPoints, null);
    assert.equal(zero.body.discountLimitBasisPoints, 0);
  } finally { await removeUsers([admin.id, ...(unsetId === null ? [] : [unsetId]), ...(zeroId === null ? [] : [zeroId])]); }
});

test('HTTP: team rejects invalid commercial limits, profiles, and goals', { concurrency: false }, async () => {
  const admin = await authenticatedAdmin();
  try {
    await admin.agent.post('/api/team/users').set('x-csrf-token', admin.csrfToken).send({ commissionRateBasisPoints: 10_001, email: `invalid-${randomUUID()}@example.test`, name: 'Invalid commission', role: 'CONSULTANT' }).expect(400);
    await admin.agent.post('/api/team/users').set('x-csrf-token', admin.csrfToken).send({ email: `invalid-role-${randomUUID()}@example.test`, name: 'Invalid role', role: 'OWNER' }).expect(400);
    await admin.agent.post('/api/team/users').set('x-csrf-token', admin.csrfToken).send({ email: `invalid-profile-${randomUUID()}@example.test`, name: 'Invalid profile', profileId: 'missing-profile', role: 'CONSULTANT' }).expect(400);
    await admin.agent.post('/api/team/profiles').set('x-csrf-token', admin.csrfToken).send({ discountLimitBasisPoints: -1, name: 'Invalid profile limit' }).expect(400);
    await admin.agent.post('/api/team/goals').set('x-csrf-token', admin.csrfToken).send({ referenceMonth: '2026-07-01', scope: 'OTHER', targetCents: 100 }).expect(400);
    await admin.agent.post('/api/team/goals').set('x-csrf-token', admin.csrfToken).send({ referenceMonth: '2026-07-01', scope: 'INDIVIDUAL', sellerId: 'missing-seller', targetCents: -100 }).expect(400);
  } finally { await removeUsers([admin.id]); }
});

test('HTTP: role change rejects persisted profile and individual limits above the new ceiling', { concurrency: false }, async () => {
  const admin = await authenticatedAdmin();
  const profile = await prisma.accessProfile.create({ data: { discountLimitBasisPoints: 10_000, name: `High profile ${randomUUID()}` } });
  const member = await prisma.systemUser.create({ data: { commissionRateBasisPoints: 500, discountLimitBasisPoints: 10_000, emailNormalized: `ceiling-${randomUUID()}@example.test`, name: 'Ceiling member', profileId: profile.id, role: 'ADMIN' } });
  try {
    await admin.agent.patch(`/api/team/users/${member.id}`).set('x-csrf-token', admin.csrfToken).send({ role: 'MARKETING' }).expect(400);
    const unchanged = await prisma.systemUser.findUniqueOrThrow({ where: { id: member.id } });
    assert.equal(unchanged.role, 'ADMIN');
    assert.equal(unchanged.discountLimitBasisPoints, 10_000);
    assert.equal(unchanged.profileId, profile.id);
  } finally {
    await removeUsers([admin.id, member.id]);
    await prisma.accessProfile.delete({ where: { id: profile.id } });
  }
});
