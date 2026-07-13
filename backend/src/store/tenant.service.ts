import { prisma } from '../prisma';

/**
 * Ensures every SystemUser has at least one active StoreMember record.
 * Creates a default store if none exists, then links all unlinked users.
 * This is idempotent and safe to call on every startup.
 */
export async function ensureDefaultStoreAndMembers(): Promise<void> {
  let defaultStore = await prisma.store.findFirst({
    orderBy: { createdAt: 'asc' },
    select: { id: true },
  });

  if (defaultStore === null) {
    defaultStore = await prisma.store.create({
      data: {
        name: 'Loja Principal',
        tradeName: 'Loja Principal',
      },
      select: { id: true },
    });
  }

  const usersWithoutMembership = await prisma.systemUser.findMany({
    where: {
      active: true,
      storeMembers: { none: {} },
    },
    select: { id: true, role: true },
  });

  if (usersWithoutMembership.length > 0) {
    for (const user of usersWithoutMembership) {
      try {
        await prisma.storeMember.create({
          data: {
            userId: user.id,
            storeId: defaultStore.id,
            role: user.role === 'ADMIN' ? 'OWNER' : 'MEMBER',
          },
        });
      } catch {
        // Unique constraint violation — member already exists, skip.
      }
    }
  }
}

/**
 * Get the store identity for the given store ID.
 */
export async function getStoreIdentity(storeId: string) {
  const store = await prisma.store.findUnique({ where: { id: storeId } });
  if (store === null) throw new Error('Loja não encontrada.');
  return store;
}

/**
 * Update the store identity. Only allows updating display fields.
 */
export async function updateStoreIdentity(
  storeId: string,
  data: {
    name?: string;
    tradeName?: string;
    cnpj?: string;
    phone?: string;
    email?: string;
    address?: string;
    city?: string;
    state?: string;
    zipCode?: string;
  },
) {
  return prisma.store.update({ where: { id: storeId }, data });
}
