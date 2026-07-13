import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { prisma } from '../prisma';
import { ensureDefaultStoreAndMembers, getStoreIdentity } from './tenant.service';

async function cleanup() {
  await prisma.storeMember.deleteMany();
  await prisma.store.deleteMany();
}

describe('tenant.service', () => {
  before(async () => {
    await cleanup();
  });

  after(async () => {
    await cleanup();
    await prisma.$disconnect();
  });

  it('creates a default store when none exists', async () => {
    await ensureDefaultStoreAndMembers();
    const stores = await prisma.store.findMany();
    assert.equal(stores.length, 1);
    assert.equal(stores[0]!.name, 'Loja Principal');
  });

  it('links existing users to the default store', async () => {
    const users = await prisma.systemUser.findMany({ where: { active: true } });
    const members = await prisma.storeMember.findMany();
    assert.equal(members.length, users.length);
    for (const member of members) {
      assert.equal(member.active, true);
    }
  });

  it('is idempotent — second call does not create duplicates', async () => {
    const countBefore = await prisma.store.count();
    await ensureDefaultStoreAndMembers();
    const countAfter = await prisma.store.count();
    assert.equal(countBefore, countAfter);
    const members = await prisma.storeMember.findMany();
    const users = await prisma.systemUser.findMany({ where: { active: true } });
    assert.equal(members.length, users.length);
  });

  it('getStoreIdentity returns the created store', async () => {
    const stores = await prisma.store.findMany();
    const store = await getStoreIdentity(stores[0]!.id);
    assert.equal(store.name, 'Loja Principal');
  });

  it('getStoreIdentity throws for unknown store', async () => {
    await assert.rejects(
      () => getStoreIdentity('non-existent-id'),
      { message: 'Loja não encontrada.' },
    );
  });
});
