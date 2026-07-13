import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { prisma } from '../prisma';
import {
  assignBarcode,
  createInventoryItem,
  deductStockForSale,
  getInventoryItem,
  getMovementHistory,
  listInventory,
  lookupByBarcode,
  replaceBarcode,
  restoreStockForSale,
  MOVEMENT_TYPE,
} from './inventory.service';
import { ensureDefaultStoreAndMembers } from '../store/tenant.service';

let testStoreId: string;
let testItemId: string;

async function cleanup() {
  await prisma.stockMovement.deleteMany();
  await prisma.barcodeReplacementAudit.deleteMany();
  await prisma.barcode.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.inventoryItem.deleteMany();
}

describe('inventory.service', () => {
  before(async () => {
    await cleanup();
    await ensureDefaultStoreAndMembers();
    const store = await prisma.store.findFirst();
    assert.ok(store, 'Default store should exist');
    testStoreId = store.id;
  });

  after(async () => {
    await cleanup();
    await prisma.$disconnect();
  });

  it('creates an inventory item with initial stock movement', async () => {
    const item = await createInventoryItem({
      storeId: testStoreId,
      code: 'ARM-001',
      sku: 'ARM-001-BLK',
      name: 'Armação Clássica Preta',
      category: 'ARMACAO',
      brand: 'OptiStyle',
      stock: 10,
      minStock: 2,
      price: 199.90,
      costCents: 8000,
    });
    testItemId = item.id;
    assert.equal(item.stock, 10);
    assert.equal(item.storeId, testStoreId);

    const movements = await getMovementHistory(item.id);
    assert.equal(movements.length, 1);
    assert.equal(movements[0]!.type, MOVEMENT_TYPE.INITIAL_STOCK);
    assert.equal(movements[0]!.quantity, 10);
  });

  it('assigns a barcode to an item', async () => {
    const barcode = await assignBarcode(testItemId);
    assert.ok(barcode.value.length > 0);
    assert.ok(barcode.id.length > 0);
  });

  it('assigns a custom barcode value', async () => {
    const barcode = await assignBarcode(testItemId, '7891234567890');
    assert.equal(barcode.value, '7891234567890');
  });

  it('rejects duplicate barcode value', async () => {
    await assert.rejects(
      () => assignBarcode(testItemId, '7891234567890'),
      (error: Error) => error.message.includes('já está em uso'),
    );
  });

  it('looks up an item by barcode', async () => {
    const result = await lookupByBarcode('7891234567890');
    assert.ok(result);
    assert.equal(result.inventoryItem.id, testItemId);
  });

  it('returns null for unknown barcode', async () => {
    const result = await lookupByBarcode('0000000000000');
    assert.equal(result, null);
  });

  it('replaces a barcode with audit trail', async () => {
    const barcodes = await prisma.barcode.findMany({
      where: { inventoryItemId: testItemId, value: '7891234567890' },
    });
    const oldBarcode = barcodes[0]!;

    const newBarcode = await replaceBarcode(
      oldBarcode.id,
      '9999999999999',
      'Etiqueta danificada',
    );
    assert.equal(newBarcode.value, '9999999999999');
    assert.equal(newBarcode.active, true);

    // Old barcode should be inactive
    const old = await prisma.barcode.findUnique({ where: { id: oldBarcode.id } });
    assert.equal(old!.active, false);

    // Audit trail should exist
    const audits = await prisma.barcodeReplacementAudit.findMany({
      where: { oldBarcodeId: oldBarcode.id },
    });
    assert.equal(audits.length, 1);
    assert.equal(audits[0]!.reason, 'Etiqueta danificada');
  });

  it('deducts stock for a sale with movement record', async () => {
    await prisma.$transaction(async (tx) => {
      await deductStockForSale(tx, testItemId, 3, 'test-order-1', testStoreId);
    });

    const item = await getInventoryItem(testItemId);
    assert.equal(item.stock, 7); // 10 - 3

    const movements = await getMovementHistory(testItemId);
    const deduction = movements.find((m) => m.type === MOVEMENT_TYPE.SALE_DEDUCTION);
    assert.ok(deduction);
    assert.equal(deduction.quantity, -3);
    assert.equal(deduction.referenceId, 'test-order-1');
  });

  it('rejects deduction when stock is insufficient', async () => {
    await assert.rejects(
      () =>
        prisma.$transaction(async (tx) => {
          await deductStockForSale(tx, testItemId, 100, 'test-order-2', testStoreId);
        }),
      (error: Error) => error.message.includes('Estoque insuficiente'),
    );
  });

  it('restores stock for a cancelled sale with movement record', async () => {
    await prisma.$transaction(async (tx) => {
      await restoreStockForSale(tx, testItemId, 3, 'test-order-1', testStoreId);
    });

    const item = await getInventoryItem(testItemId);
    assert.equal(item.stock, 10); // restored

    const movements = await getMovementHistory(testItemId);
    const restore = movements.find((m) => m.type === MOVEMENT_TYPE.SALE_RESTORE);
    assert.ok(restore);
    assert.equal(restore.quantity, 3);
  });

  it('lists inventory filtered by store', async () => {
    const items = await listInventory(testStoreId);
    assert.ok(items.length >= 1);
    assert.ok(items.every((item) => item.storeId === testStoreId));
  });

  it('getInventoryItem includes barcodes and recent movements', async () => {
    const item = await getInventoryItem(testItemId);
    assert.ok(Array.isArray(item.barcodes));
    assert.ok(Array.isArray(item.stockMovements));
    assert.ok(item.barcodes.length > 0);
    assert.ok(item.stockMovements.length > 0);
  });
});
