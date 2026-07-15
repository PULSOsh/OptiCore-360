import { PrismaClient } from '@prisma/client';
import { AsyncLocalStorage } from 'async_hooks';

export const tenantStorage = new AsyncLocalStorage<{ storeId: string }>();

const basePrisma = new PrismaClient();

function hasStoreId(model: string | undefined): boolean {
  if (!model) return false;
  const tenantModels = [
    'Customer', 'Order', 'Appointment', 'Prescription', 
    'OpticalProfileRequest', 'StockMovement', 'DocumentSnapshot',
    'BankAccount', 'FinancialCategory', 'FinancialTransaction', 'InventoryItem'
  ];
  return tenantModels.includes(model);
}

export const prisma = basePrisma.$extends({
  query: {
    $allModels: {
      async findMany({ model, args, query }) {
        const store = tenantStorage.getStore();
        if (store && hasStoreId(model)) {
          args = args || {};
          (args as any).where = { ...(args as any).where, storeId: store.storeId };
        }
        return query(args);
      },
      async findFirst({ model, args, query }) {
        const store = tenantStorage.getStore();
        if (store && hasStoreId(model)) {
          args = args || {};
          (args as any).where = { ...(args as any).where, storeId: store.storeId };
        }
        return query(args);
      },
      async update({ model, args, query }) {
        const store = tenantStorage.getStore();
        if (store && hasStoreId(model)) {
          args = args || {};
          (args as any).where = { ...(args as any).where, storeId: store.storeId };
        }
        return query(args);
      },
      async updateMany({ model, args, query }) {
        const store = tenantStorage.getStore();
        if (store && hasStoreId(model)) {
          args = args || {};
          (args as any).where = { ...(args as any).where, storeId: store.storeId };
        }
        return query(args);
      },
      async delete({ model, args, query }) {
        const store = tenantStorage.getStore();
        if (store && hasStoreId(model)) {
          args = args || {};
          (args as any).where = { ...(args as any).where, storeId: store.storeId };
        }
        return query(args);
      },
      async deleteMany({ model, args, query }) {
        const store = tenantStorage.getStore();
        if (store && hasStoreId(model)) {
          args = args || {};
          (args as any).where = { ...(args as any).where, storeId: store.storeId };
        }
        return query(args);
      },
      async count({ model, args, query }) {
        const store = tenantStorage.getStore();
        if (store && hasStoreId(model)) {
          args = args || {};
          (args as any).where = { ...(args as any).where, storeId: store.storeId };
        }
        return query(args);
      }
    }
  }
}) as unknown as PrismaClient;
