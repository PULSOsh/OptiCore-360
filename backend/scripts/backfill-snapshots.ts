import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const SALE_TYPE = { SALE: 'SALE', REPAIR: 'REPAIR' };
const SALE_STATUS = {
  DRAFT: 'DRAFT',
  QUOTE: 'QUOTE',
  AWAITING_PAYMENT: 'AWAITING_PAYMENT',
  CONFIRMED: 'CONFIRMED',
  IN_PRODUCTION: 'IN_PRODUCTION',
  READY: 'READY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
  LOST: 'LOST',
};

const statusAliases: Record<string, string> = {
  pendente: SALE_STATUS.CONFIRMED,
  'em producao': SALE_STATUS.IN_PRODUCTION,
  laboratorio: SALE_STATUS.IN_PRODUCTION,
  pronto: SALE_STATUS.READY,
  entregue: SALE_STATUS.DELIVERED,
};

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function canonicalStatus(value: string): string {
  if (Object.values(SALE_STATUS).includes(value)) return value;
  return statusAliases[normalizeText(value)] || SALE_STATUS.CONFIRMED;
}

function serializeOrder(order: any) {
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

async function main() {
  const orders = await prisma.order.findMany({
    include: {
      customer: true,
      items: { include: { inventoryItem: true } },
      payments: true,
      installments: { orderBy: { number: 'asc' } },
      opticalLink: true,
    },
  });

  console.log(`Found ${orders.length} orders to backfill`);

  const users = await prisma.systemUser.findMany();
  const adminId = users.find(u => u.role === 'ADMIN')?.id || users[0]?.id;
  
  if (!adminId) {
    console.log('No user found');
    return;
  }

  // Find a store
  const store = await prisma.store.findFirst();
  const storeId = store?.id || 'default-store';

  for (const order of orders) {
    const isQuote = canonicalStatus(order.status) === SALE_STATUS.QUOTE;
    const type = isQuote ? 'QUOTE' : 'RECEIPT';
    const referenceId = order.id;

    const existing = await prisma.documentSnapshot.findFirst({
      where: { referenceId, type }
    });

    if (existing) {
      console.log(`Snapshot already exists for order ${order.id}`);
      continue;
    }

    const serialized = serializeOrder(order);
    const crypto = require('crypto');
    const snapshotJson = JSON.stringify(serialized);
    const contentHash = crypto.createHash('sha256').update(snapshotJson).digest('hex');

    await prisma.documentSnapshot.create({
      data: {
        storeId,
        type,
        referenceType: 'Order',
        referenceId,
        version: 1,
        generatedBy: adminId,
        status: 'READY',
        contentHash,
        snapshotJson
      }
    });

    console.log(`Created snapshot for order ${order.id}`);
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
