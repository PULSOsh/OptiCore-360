import { PrismaClient } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var __opticorePrisma: PrismaClient | undefined;
}

export const prisma = globalThis.__opticorePrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalThis.__opticorePrisma = prisma;
}

export * from '@prisma/client';
