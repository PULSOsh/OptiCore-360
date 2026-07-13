import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { getIdentity, updateIdentity } from './store.controller';
import { prisma } from '../prisma';
import { ensureDefaultStoreAndMembers } from './tenant.service';

let testStoreId: string;

async function cleanup() {
  await prisma.storeMember.deleteMany();
  await prisma.store.deleteMany();
  await prisma.systemUser.deleteMany();
  await prisma.accessProfile.deleteMany();
}

describe('store.controller', () => {
  before(async () => {
    await cleanup();
    await ensureDefaultStoreAndMembers();
    const store = await prisma.store.findFirst();
    testStoreId = store!.id;
  });

  after(async () => {
    await cleanup();
    await prisma.$disconnect();
  });

  it('getIdentity returns the store based on auth.storeId', async () => {
    let responseData: any;
    const req = { auth: { storeId: testStoreId } } as any;
    const res = {
      json: (data: any) => { responseData = data; }
    } as any;
    
    await getIdentity(req, res);
    assert.equal(responseData.id, testStoreId);
    assert.equal(responseData.name, 'Loja Principal');
  });

  it('updateIdentity prevents IDOR by ignoring body.id and using auth.storeId', async () => {
    let responseData: any;
    const req = {
      auth: { storeId: testStoreId },
      body: { id: 'fake-id', name: 'Nome Atualizado' }
    } as any;
    const res = {
      json: (data: any) => { responseData = data; },
      status: () => res
    } as any;

    await updateIdentity(req, res);
    assert.equal(responseData.id, testStoreId); // Not fake-id
    assert.equal(responseData.name, 'Nome Atualizado');
  });

  it('updateIdentity rejects invalid CNPJ', async () => {
    let statusSet = 200;
    let responseData: any;
    const req = {
      auth: { storeId: testStoreId },
      body: { cnpj: '123' }
    } as any;
    const res = {
      status: (code: number) => { statusSet = code; return res; },
      json: (data: any) => { responseData = data; }
    } as any;

    await updateIdentity(req, res);
    assert.equal(statusSet, 400);
    assert.ok(responseData.message.includes('CNPJ'));
  });
});
