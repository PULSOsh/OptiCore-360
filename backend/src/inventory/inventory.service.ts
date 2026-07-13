import type { Prisma } from '@prisma/client';

import { prisma } from '../prisma';

export class InventoryDomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number = 400,
  ) {
    super(message);
    this.name = 'InventoryDomainError';
  }
}

// ── Movement Types ────────────────────────────────────────────────────

export const MOVEMENT_TYPE = {
  SALE_DEDUCTION: 'SALE_DEDUCTION',
  SALE_RESTORE: 'SALE_RESTORE',
  MANUAL_ADJUSTMENT: 'MANUAL_ADJUSTMENT',
  INITIAL_STOCK: 'INITIAL_STOCK',
  PURCHASE: 'PURCHASE',
  LOSS: 'LOSS',
  TRANSFER: 'TRANSFER',
} as const;

export type MovementType = (typeof MOVEMENT_TYPE)[keyof typeof MOVEMENT_TYPE];

// ── Barcode Generation ────────────────────────────────────────────────

const BARCODE_LENGTH = 13;
const MAX_BARCODE_RETRIES = 5;

function generateBarcodeValue(): string {
  const digits = Array.from({ length: BARCODE_LENGTH }, () =>
    Math.floor(Math.random() * 10),
  ).join('');
  return digits;
}

export async function assignBarcode(
  inventoryItemId: string,
  customValue?: string,
): Promise<{ id: string; value: string }> {
  for (let attempt = 0; attempt < MAX_BARCODE_RETRIES; attempt++) {
    const value = customValue ?? generateBarcodeValue();
    try {
      const barcode = await prisma.barcode.create({
        data: { value, inventoryItemId },
        select: { id: true, value: true },
      });
      return barcode;
    } catch (error: unknown) {
      if (
        customValue !== undefined ||
        !(error instanceof Error) ||
        !error.message.includes('Unique constraint')
      ) {
        throw new InventoryDomainError(
          'BARCODE_COLLISION',
          customValue
            ? `O código de barras "${customValue}" já está em uso.`
            : 'Falha ao gerar código de barras único.',
          409,
        );
      }
      // Auto-generated collision, retry
    }
  }
  throw new InventoryDomainError(
    'BARCODE_COLLISION',
    'Não foi possível gerar um código de barras único após várias tentativas.',
    500,
  );
}

export async function replaceBarcode(
  oldBarcodeId: string,
  newValue: string,
  reason: string,
  actorId?: string,
) {
  return prisma.$transaction(async (tx) => {
    const old = await tx.barcode.findUnique({ where: { id: oldBarcodeId } });
    if (!old) throw new InventoryDomainError('NOT_FOUND', 'Código de barras não encontrado.', 404);

    await tx.barcode.update({ where: { id: oldBarcodeId }, data: { active: false } });

    const newBarcode = await tx.barcode.create({
      data: { value: newValue, inventoryItemId: old.inventoryItemId },
    });

    await tx.barcodeReplacementAudit.create({
      data: {
        oldBarcodeId,
        newBarcodeValue: newValue,
        reason,
        actorId: actorId ?? null,
      },
    });

    return newBarcode;
  });
}

export async function lookupByBarcode(barcodeValue: string) {
  const barcode = await prisma.barcode.findUnique({
    where: { value: barcodeValue },
    include: { inventoryItem: true },
  });
  if (!barcode || !barcode.active) {
    return null;
  }
  return barcode;
}

// ── Stock Movement ────────────────────────────────────────────────────

export async function recordMovement(
  tx: Prisma.TransactionClient,
  input: {
    inventoryItemId: string;
    storeId: string | null | undefined;
    type: string;
    quantity: number;
    reason: string | null | undefined;
    referenceType: string | null | undefined;
    referenceId: string | null | undefined;
    actorId: string | null | undefined;
  },
) {
  return tx.stockMovement.create({
    data: {
      inventoryItemId: input.inventoryItemId,
      storeId: input.storeId ?? null,
      type: input.type,
      quantity: input.quantity,
      reason: input.reason ?? null,
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
      actorId: input.actorId ?? null,
    },
  });
}

/**
 * Deduct stock for a sale, recording a StockMovement.
 * Returns the number of units actually deducted.
 */
export async function deductStockForSale(
  tx: Prisma.TransactionClient,
  inventoryItemId: string,
  quantity: number,
  orderId: string,
  storeId?: string,
  actorId?: string,
): Promise<number> {
  const updated = await tx.inventoryItem.updateMany({
    where: { id: inventoryItemId, stock: { gte: quantity } },
    data: { stock: { decrement: quantity } },
  });
  if (updated.count !== 1) {
    throw new InventoryDomainError(
      'INSUFFICIENT_STOCK',
      'Estoque insuficiente.',
      409,
    );
  }
  await recordMovement(tx, {
    inventoryItemId,
    storeId: storeId ?? null,
    type: MOVEMENT_TYPE.SALE_DEDUCTION,
    quantity: -quantity,
    reason: null,
    referenceType: 'Order',
    referenceId: orderId,
    actorId: actorId ?? null,
  });
  return quantity;
}

/**
 * Restore stock after a sale cancellation, recording a StockMovement.
 */
export async function restoreStockForSale(
  tx: Prisma.TransactionClient,
  inventoryItemId: string,
  quantity: number,
  orderId: string,
  storeId?: string,
  actorId?: string,
): Promise<void> {
  await tx.inventoryItem.update({
    where: { id: inventoryItemId },
    data: { stock: { increment: quantity } },
  });
  await recordMovement(tx, {
    inventoryItemId,
    storeId: storeId ?? null,
    type: MOVEMENT_TYPE.SALE_RESTORE,
    quantity,
    reason: null,
    referenceType: 'Order',
    referenceId: orderId,
    actorId: actorId ?? null,
  });
}

// ── Inventory CRUD ────────────────────────────────────────────────────

export async function listInventory(storeId?: string) {
  const where = storeId ? { storeId, active: true } : { active: true };
  return prisma.inventoryItem.findMany({
    where,
    include: { barcodes: { where: { active: true } } },
    orderBy: [{ category: 'asc' }, { name: 'asc' }],
  });
}

export async function getInventoryItem(id: string) {
  const item = await prisma.inventoryItem.findUnique({
    where: { id },
    include: {
      barcodes: { where: { active: true } },
      stockMovements: { orderBy: { createdAt: 'desc' }, take: 20 },
    },
  });
  if (!item) throw new InventoryDomainError('NOT_FOUND', 'Item não encontrado.', 404);
  return item;
}

export async function createInventoryItem(data: {
  storeId?: string;
  code: string;
  sku?: string;
  name: string;
  category: string;
  brand: string;
  stock?: number;
  minStock?: number;
  price: number;
  costCents?: number;
}) {
  const item = await prisma.inventoryItem.create({
    data: {
      storeId: data.storeId ?? null,
      code: data.code,
      sku: data.sku ?? null,
      name: data.name,
      category: data.category,
      brand: data.brand,
      stock: data.stock ?? 0,
      minStock: data.minStock ?? 0,
      price: data.price,
      costCents: data.costCents ?? 0,
    },
  });

  // Record initial stock movement if any
  if ((data.stock ?? 0) > 0) {
    await prisma.stockMovement.create({
      data: {
        inventoryItemId: item.id,
        storeId: data.storeId ?? null,
        type: MOVEMENT_TYPE.INITIAL_STOCK,
        quantity: data.stock ?? 0,
        reason: 'Estoque inicial',
      },
    });
  }

  return item;
}

export async function getMovementHistory(
  inventoryItemId: string,
  limit: number = 50,
) {
  return prisma.stockMovement.findMany({
    where: { inventoryItemId },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
}
