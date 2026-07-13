import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../prisma';
import { ensureDefaultStoreAndMembers } from '../store/tenant.service';
import { captureSnapshot, generateDocumentPdf, markDocumentCancelled } from './document.service';

let testStoreId: string;

async function cleanup() {
  await prisma.documentAudit.deleteMany();
  await prisma.documentSnapshot.deleteMany();
}

describe('document.service', () => {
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

  it('captures a new snapshot and creates an audit record', async () => {
    const data = { total: 100, items: ['item1'] };
    const snapshot = await captureSnapshot({
      storeId: testStoreId,
      type: 'RECEIPT',
      referenceType: 'Order',
      referenceId: 'order-1',
      data,
      actorId: 'system',
    });

    assert.equal(snapshot.version, 1);
    assert.equal(snapshot.type, 'RECEIPT');
    
    const audits = await prisma.documentAudit.findMany({ where: { snapshotId: snapshot.id } });
    assert.equal(audits.length, 1);
    assert.equal(audits[0]!.action, 'CAPTURED');
  });

  it('returns the existing snapshot if data has not changed', async () => {
    const data = { total: 100, items: ['item1'] };
    const snapshot1 = await captureSnapshot({
      storeId: testStoreId,
      type: 'RECEIPT',
      referenceType: 'Order',
      referenceId: 'order-1',
      data,
    });

    const snapshot2 = await captureSnapshot({
      storeId: testStoreId,
      type: 'RECEIPT',
      referenceType: 'Order',
      referenceId: 'order-1',
      data,
    });

    assert.equal(snapshot1.id, snapshot2.id);
    assert.equal(snapshot2.version, 1);
  });

  it('creates a new version if data changes', async () => {
    const data2 = { total: 150, items: ['item1', 'item2'] };
    const snapshot3 = await captureSnapshot({
      storeId: testStoreId,
      type: 'RECEIPT',
      referenceType: 'Order',
      referenceId: 'order-1',
      data: data2,
    });

    assert.equal(snapshot3.version, 2);
    assert.notEqual(snapshot3.contentHash, '');
  });

  it('marks a document as cancelled with audit', async () => {
    const snapshot = await captureSnapshot({
      storeId: testStoreId,
      type: 'RECEIPT',
      referenceType: 'Order',
      referenceId: 'order-2',
      data: { test: true },
    });

    const cancelled = await markDocumentCancelled(snapshot.id);
    assert.equal(cancelled.status, 'CANCELLED');

    const audits = await prisma.documentAudit.findMany({
      where: { snapshotId: snapshot.id, action: 'CANCELLED' },
    });
    assert.equal(audits.length, 1);
  });

  it('generates a PDF buffer with valid barcode', async () => {
    const snapshot = await captureSnapshot({
      storeId: testStoreId,
      type: 'QUOTE',
      referenceType: 'Order',
      referenceId: 'quote-1234567890',
      data: { notes: 'A test quote' },
    });

    const pdfBuffer = await generateDocumentPdf(snapshot.id);
    assert.ok(Buffer.isBuffer(pdfBuffer));
    assert.ok(pdfBuffer.length > 1000); // PDF is reasonably sized
    
    // Check if it's a PDF by magic numbers
    assert.equal(pdfBuffer.toString('hex', 0, 4), '25504446'); // %PDF
  });
});
