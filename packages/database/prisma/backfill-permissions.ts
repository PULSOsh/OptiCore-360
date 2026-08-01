import { prisma } from '../src/client';
import { SYSTEM_PERMISSIONS, SYSTEM_ROLES } from '../src/permissions';

async function main() {
  for (const permission of SYSTEM_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: permission.code },
      update: { description: permission.description },
      create: permission,
    });
  }

  const roles = await prisma.role.findMany({ where: { isSystem: true } });

  for (const role of roles) {
    const systemRole = SYSTEM_ROLES.find((r) => r.name === role.name);
    if (!systemRole) continue;

    for (const permissionCode of systemRole.permissions) {
      const permission = await prisma.permission.findUnique({ where: { code: permissionCode } });
      if (!permission) continue;

      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }
  }

  console.log(`Backfill concluido: ${roles.length} papeis de sistema verificados.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
