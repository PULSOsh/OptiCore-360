import { prisma } from '../src/client';
import { SYSTEM_PERMISSIONS } from '../src/permissions';

async function main() {
  for (const permission of SYSTEM_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: permission.code },
      update: { description: permission.description },
      create: permission,
    });
  }
  console.log(`Seed concluido: ${SYSTEM_PERMISSIONS.length} permissoes globais.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
