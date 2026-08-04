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

  const tenants = await prisma.tenant.findMany({ select: { id: true } });

  for (const tenant of tenants) {
    for (const systemRole of SYSTEM_ROLES) {
      const role = await prisma.role.upsert({
        where: { tenantId_name: { tenantId: tenant.id, name: systemRole.name } },
        update: { description: systemRole.description, isSystem: true },
        create: {
          tenantId: tenant.id,
          name: systemRole.name,
          description: systemRole.description,
          isSystem: true,
        },
      });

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
  }

  console.log(`Backfill concluido: ${tenants.length} tenant(s) verificados (papeis criados/atualizados conforme SYSTEM_ROLES).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
