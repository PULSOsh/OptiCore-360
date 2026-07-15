import type { Prisma } from '@prisma/client';

import { prisma } from '../prisma';
import { captureSnapshot, markDocumentCancelledByReference } from '../documents/document.service';
import { createTimelineEvent } from '../timeline/timeline.service';
import {
  INSTALLMENT_STATUS,
  SALE_STATUS,
  SALE_TYPE,
  SalesDomainError,
  type SaleInput,
  type SaleStatus,
  type SaleTotals,
} from './sales.types';
import { assertDiscountsWithinLimit, effectiveDiscountLimit } from './sales.discounts';

const orderInclude = {
  customer: true,
  items: { include: { inventoryItem: true } },
  payments: true,
  installments: { orderBy: { number: 'asc' as const } },
  opticalLink: true,
};

const statusAliases: Record<string, SaleStatus> = {
  pendente: SALE_STATUS.CONFIRMED,
  'em producao': SALE_STATUS.IN_PRODUCTION,
  laboratorio: SALE_STATUS.IN_PRODUCTION,
  pronto: SALE_STATUS.READY,
  entregue: SALE_STATUS.DELIVERED,
};

const statusLabels: Record<SaleStatus, string> = {
  DRAFT: 'Rascunho',
  QUOTE: 'Orçamento',
  AWAITING_PAYMENT: 'Aguardando pagamento',
  CONFIRMED: 'Confirmada',
  IN_PRODUCTION: 'Em produção',
  READY: 'Pronta',
  DELIVERED: 'Entregue',
  CANCELLED: 'Cancelada',
  LOST: 'Perdida',
};

const allowedTransitions: Record<SaleStatus, SaleStatus[]> = {
  DRAFT: [SALE_STATUS.QUOTE],
  QUOTE: [],
  AWAITING_PAYMENT: [],
  CONFIRMED: [SALE_STATUS.IN_PRODUCTION, SALE_STATUS.READY],
  IN_PRODUCTION: [SALE_STATUS.READY],
  READY: [SALE_STATUS.DELIVERED],
  DELIVERED: [],
  CANCELLED: [],
  LOST: [],
};

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function canonicalStatus(value: string): SaleStatus {
  if (Object.values(SALE_STATUS).includes(value as SaleStatus)) return value as SaleStatus;
  return statusAliases[normalizeText(value)] || SALE_STATUS.CONFIRMED;
}

function commercialNumber(prefix: string) {
  const date = new Date();
  const stamp =
    String(date.getFullYear()).slice(-2) +
    String(date.getMonth() + 1).padStart(2, '0') +
    String(date.getDate()).padStart(2, '0');
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return prefix + '-' + stamp + '-' + suffix;
}

function serializeOrder<T extends {
  status: string;
  type: string;
  value: number;
  totalCents: number;
  paidCents: number;
  balanceCents: number;
  saleNumber: string | null;
  osNumber: string | null;
}>(order: T) {
  const totalCents = order.totalCents || Math.round(order.value * 100);
  return {
    ...order,
    saleNumber: order.saleNumber || order.osNumber || 'LEGADO',
    type: order.type || SALE_TYPE.SALE,
    status: canonicalStatus(order.status),
    totalCents,
    paidCents: order.paidCents || totalCents,
    balanceCents: order.totalCents ? order.balanceCents : 0,
  };
}

async function validateOpticalOwnership(
  transaction: Prisma.TransactionClient,
  input: SaleInput,
) {
  if (input.prescriptionId) {
    const prescription = await transaction.prescription.findFirst({
      where: { id: input.prescriptionId, customerId: input.customerId },
      select: { id: true },
    });
    if (!prescription) {
      throw new SalesDomainError(
        'OPTICAL_OWNER_MISMATCH',
        'A medição selecionada não pertence ao cliente.',
      );
    }
  }

  if (input.measurementId) {
    const measurement = await transaction.opticalMeasurement.findFirst({
      where: { id: input.measurementId, customerId: input.customerId },
      select: { id: true },
    });
    if (!measurement) {
      throw new SalesDomainError(
        'OPTICAL_OWNER_MISMATCH',
        'A medição selecionada não pertence ao cliente.',
      );
    }
  }
}

function nestedData(input: SaleInput) {
  const opticalData =
    input.prescriptionId || input.measurementId
      ? {
          opticalLink: {
            create: {
              customerId: input.customerId,
              prescriptionId: input.prescriptionId ?? null,
              measurementId: input.measurementId ?? null,
            },
          },
        }
      : {};

  return {
    items: {
      create: input.items.map((item) => ({
        inventoryItemId: item.inventoryItemId ?? null,
        category: item.category,
        description: item.description,
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
        discountCents: Math.round(
          (item.quantity * item.unitPriceCents * item.discountBasisPoints) / 10_000,
        ),
        warrantyMonths: item.warrantyMonths,
      })),
    },
    payments: {
      create: input.payments.map((payment) => ({
        method: payment.method,
        amountCents: payment.amountCents,
        notes: payment.notes ?? null,
      })),
    },
    installments: {
      create: input.installments.map((installment) => ({
        number: installment.number,
        amountCents: installment.amountCents,
        dueDate: new Date(installment.dueDate),
        status: INSTALLMENT_STATUS.PENDING,
      })),
    },
    ...opticalData,
  };
}

async function assertActorDiscountLimit(
  transaction: Prisma.TransactionClient,
  actorId: string,
  input: SaleInput,
): Promise<void> {
  const actor = await transaction.systemUser.findFirst({
    where: { active: true, id: actorId },
    select: {
      discountLimitBasisPoints: true,
      profile: { select: { discountLimitBasisPoints: true } },
      role: true,
    },
  });
  if (actor === null) {
    throw new SalesDomainError('AUTHENTICATION_REQUIRED', 'Sessão inválida ou expirada.', 401);
  }
  assertDiscountsWithinLimit(
    input,
    effectiveDiscountLimit({
      profileLimitBasisPoints: actor.profile?.discountLimitBasisPoints ?? null,
      role: actor.role,
      userLimitBasisPoints: actor.discountLimitBasisPoints,
    }),
  );
}

function orderData(input: SaleInput, totals: SaleTotals, status: SaleStatus) {
  return {
    customerId: input.customerId,
    product: input.items.map((item) => item.description).join(', '),
    value: totals.totalCents / 100,
    type: input.type,
    status,
    subtotalCents: totals.subtotalCents,
    discountCents: totals.discountCents,
    totalCents: totals.totalCents,
    paidCents: totals.paidCents,
    balanceCents: totals.balanceCents,
    sellerName: input.sellerName ?? null,
    expectedDelivery: input.expectedDelivery ? new Date(input.expectedDelivery) : null,
    quoteValidUntil: input.quoteValidUntil ? new Date(input.quoteValidUntil) : null,
    notes: input.notes ?? null,
  };
}

async function deductInventory(transaction: Prisma.TransactionClient, orderId: string) {
  const items = await transaction.orderItem.findMany({
    where: { orderId, inventoryItemId: { not: null } },
  });

  for (const item of items) {
    const updated = await transaction.inventoryItem.updateMany({
      where: { id: item.inventoryItemId || '', stock: { gte: item.quantity } },
      data: { stock: { decrement: item.quantity } },
    });
    if (updated.count !== 1) {
      throw new SalesDomainError(
        'INSUFFICIENT_STOCK',
        'Estoque insuficiente para ' + item.description + '.',
        409,
      );
    }
    await transaction.orderItem.update({
      where: { id: item.id },
      data: { stockDeductedQty: item.quantity },
    });
  }
  await transaction.order.update({
    where: { id: orderId },
    data: { inventoryDeducted: true },
  });
}

async function restoreInventory(transaction: Prisma.TransactionClient, orderId: string) {
  const items = await transaction.orderItem.findMany({
    where: { orderId, inventoryItemId: { not: null }, stockDeductedQty: { gt: 0 } },
  });
  for (const item of items) {
    await transaction.inventoryItem.update({
      where: { id: item.inventoryItemId || '' },
      data: { stock: { increment: item.stockDeductedQty } },
    });
    await transaction.orderItem.update({
      where: { id: item.id },
      data: { stockDeductedQty: 0 },
    });
  }
  await transaction.order.update({
    where: { id: orderId },
    data: { inventoryDeducted: false },
  });
}

export async function listSales(page: number = 1, limit: number = 20, search?: string) {
  const skip = (page - 1) * limit;
  const take = limit;
  
  const where: Prisma.OrderWhereInput = search ? {
    OR: [
      { saleNumber: { contains: search, mode: 'insensitive' as const } },
      { osNumber: { contains: search, mode: 'insensitive' as const } },
      { customer: { name: { contains: search, mode: 'insensitive' as const } } },
      { customer: { phone: { contains: search, mode: 'insensitive' as const } } },
      { product: { contains: search, mode: 'insensitive' as const } },
    ]
  } : {};

  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      skip,
      take,
      include: orderInclude,
      orderBy: { date: 'desc' },
    })
  ]);

  return {
    data: orders.map(serializeOrder),
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  };
}

export async function getSale(id: string) {
  const order = await prisma.order.findFirst({ where: { id, deletedAt: null }, include: orderInclude });
  if (!order) throw new SalesDomainError('NOT_FOUND', 'Venda não encontrada.', 404);
  return serializeOrder(order);
}

export async function createSale(input: SaleInput, totals: SaleTotals, actorId: string, storeId: string) {
  return prisma.$transaction(async (transaction) => {
    await assertActorDiscountLimit(transaction, actorId, input);
    await validateOpticalOwnership(transaction, input);
    const isQuote = input.type === SALE_TYPE.QUOTE;
    const order = await transaction.order.create({
      data: {
        ...orderData(input, totals, isQuote ? SALE_STATUS.QUOTE : SALE_STATUS.CONFIRMED),
        saleNumber: commercialNumber(isQuote ? 'ORC' : 'VEN'),
        osNumber: isQuote ? null : commercialNumber('OS'),
        ...nestedData(input),
      },
      include: orderInclude,
    });

    if (!isQuote) await deductInventory(transaction, order.id);

    await createTimelineEvent(transaction, {
      customerId: input.customerId,
      type: isQuote ? 'quote' : 'order',
      title: isQuote ? 'Orçamento ' + order.saleNumber : 'Venda ' + order.saleNumber,
      summary: order.product,
      status: order.status,
      responsibleName: input.sellerName || 'Não informado',
      sourceType: 'Order',
      sourceId: order.id,
      occurredAt: order.date,
    });

    const serialized = serializeOrder(
      await transaction.order.findUniqueOrThrow({ where: { id: order.id }, include: orderInclude }),
    );

    // Capture snapshot for the document engine
    await captureSnapshot({
      storeId,
      type: isQuote ? 'QUOTE' : 'RECEIPT',
      referenceType: 'Order',
      referenceId: order.id,
      data: serialized,
      actorId,
      tx: transaction,
    });

    return serialized;
  });
}

async function replaceOrderChildren(
  transaction: Prisma.TransactionClient,
  orderId: string,
  input: SaleInput,
) {
  await transaction.orderItem.deleteMany({ where: { orderId } });
  await transaction.orderPayment.deleteMany({ where: { orderId } });
  await transaction.orderInstallment.deleteMany({ where: { orderId } });
  await transaction.orderOpticalLink.deleteMany({ where: { orderId } });
  const nested = nestedData(input);
  await transaction.order.update({
    where: { id: orderId },
    data: nested,
  });
}

export async function updateQuote(id: string, input: SaleInput, totals: SaleTotals, actorId: string) {
  return prisma.$transaction(async (transaction) => {
    const existing = await transaction.order.findUnique({ where: { id } });
    if (!existing) throw new SalesDomainError('NOT_FOUND', 'Orçamento não encontrado.', 404);
    if (canonicalStatus(existing.status) !== SALE_STATUS.QUOTE) {
      throw new SalesDomainError('INVALID_STATE', 'Somente orçamentos abertos podem ser editados.', 409);
    }
    await assertActorDiscountLimit(transaction, actorId, input);
    await validateOpticalOwnership(transaction, input);
    await replaceOrderChildren(transaction, id, input);
    const order = await transaction.order.update({
      where: { id },
      data: {
        ...orderData({ ...input, type: SALE_TYPE.QUOTE }, totals, SALE_STATUS.QUOTE),
        type: SALE_TYPE.QUOTE,
      },
      include: orderInclude,
    });
    return serializeOrder(order);
  });
}

export async function confirmQuote(id: string, input: SaleInput, totals: SaleTotals, actorId: string, storeId: string) {
  return prisma.$transaction(async (transaction) => {
    const existing = await transaction.order.findUnique({ where: { id } });
    if (!existing) throw new SalesDomainError('NOT_FOUND', 'Orçamento não encontrado.', 404);
    if (canonicalStatus(existing.status) !== SALE_STATUS.QUOTE) {
      throw new SalesDomainError('INVALID_STATE', 'Este orçamento não pode mais ser convertido.', 409);
    }

    const saleInput = { ...input, type: SALE_TYPE.SALE } as const;
    await assertActorDiscountLimit(transaction, actorId, saleInput);
    await validateOpticalOwnership(transaction, saleInput);
    await replaceOrderChildren(transaction, id, saleInput);
    await transaction.order.update({
      where: { id },
      data: {
        ...orderData(saleInput, totals, SALE_STATUS.CONFIRMED),
        type: SALE_TYPE.SALE,
        osNumber: commercialNumber('OS'),
      },
    });
    await deductInventory(transaction, id);

    const order = await transaction.order.findUniqueOrThrow({
      where: { id },
      include: orderInclude,
    });
    await createTimelineEvent(transaction, {
      customerId: order.customerId,
      type: 'order',
      title: 'Orçamento convertido em ' + order.osNumber,
      summary: order.product,
      status: order.status,
      responsibleName: order.sellerName || 'Não informado',
      sourceType: 'Order',
      sourceId: order.id,
      occurredAt: new Date(),
    });

    const serialized = serializeOrder(order);

    await captureSnapshot({
      storeId,
      type: 'RECEIPT',
      referenceType: 'Order',
      referenceId: order.id,
      data: serialized,
      actorId,
      tx: transaction,
    });

    return serialized;
  });
}

export async function changeSaleStatus(id: string, requestedStatus: string) {
  const target = canonicalStatus(requestedStatus);
  return prisma.$transaction(async (transaction) => {
    const existing = await transaction.order.findUnique({ where: { id } });
    if (!existing) throw new SalesDomainError('NOT_FOUND', 'Venda não encontrada.', 404);
    const current = canonicalStatus(existing.status);
    if (!allowedTransitions[current].includes(target)) {
      throw new SalesDomainError(
        'INVALID_TRANSITION',
        'Não é possível mover de ' + statusLabels[current] + ' para ' + statusLabels[target] + '.',
        409,
      );
    }
    const updated = await transaction.order.update({
      where: { id },
      data: { status: target },
      include: orderInclude,
    });
    await createTimelineEvent(transaction, {
      customerId: updated.customerId,
      type: 'order_status',
      title: (updated.osNumber || updated.saleNumber || 'Venda') + ' atualizada',
      summary: 'Novo status: ' + target + '.',
      status: target,
      responsibleName: updated.sellerName || 'Não informado',
      sourceType: 'Order',
      sourceId: updated.id,
      occurredAt: new Date(),
    });
    return serializeOrder(updated);
  });
}

export async function cancelSale(id: string, reason: string, lost: boolean, actorId: string) {
  if (!reason.trim()) {
    throw new SalesDomainError('VALIDATION_ERROR', 'Informe o motivo do cancelamento ou perda.');
  }
  return prisma.$transaction(async (transaction) => {
    const existing = await transaction.order.findUnique({ where: { id } });
    if (!existing) throw new SalesDomainError('NOT_FOUND', 'Venda não encontrada.', 404);
    const current = canonicalStatus(existing.status);
    if (current === SALE_STATUS.DELIVERED || current === SALE_STATUS.CANCELLED || current === SALE_STATUS.LOST) {
      throw new SalesDomainError('INVALID_STATE', 'Esta operação não pode ser encerrada.', 409);
    }
    if (existing.inventoryDeducted) await restoreInventory(transaction, id);
    const status = lost ? SALE_STATUS.LOST : SALE_STATUS.CANCELLED;
    const updated = await transaction.order.update({
      where: { id },
      data: lost ? { status, lossReason: reason } : { status, cancelReason: reason },
      include: orderInclude,
    });
    await createTimelineEvent(transaction, {
      customerId: updated.customerId,
      type: lost ? 'quote_lost' : 'order_cancelled',
      title: lost ? 'Orçamento perdido' : 'Venda cancelada',
      summary: reason,
      status,
      responsibleName: updated.sellerName || 'Não informado',
      sourceType: 'Order',
      sourceId: updated.id,
      occurredAt: new Date(),
    });

    await markDocumentCancelledByReference('Order', id, actorId, transaction);

    return serializeOrder(updated);
  });
}

export async function getSalesCatalog() {
  return prisma.inventoryItem.findMany({ orderBy: [{ category: 'asc' }, { name: 'asc' }] });
}

export async function deleteSale(id: string) {
  return prisma.$transaction(async (transaction) => {
    const order = await transaction.order.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, inventoryDeducted: true },
    });
    if (!order) throw new SalesDomainError('NOT_FOUND', 'Venda não encontrada.', 404);
    if (order.inventoryDeducted) await restoreInventory(transaction, id);
    await transaction.order.update({
      where: { id },
      data: { deletedAt: new Date(), status: SALE_STATUS.CANCELLED },
    });
  });
}
