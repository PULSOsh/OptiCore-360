const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const admin = await prisma.systemUser.findFirst();
  if (!admin) {
    console.log('Admin not found');
    return;
  }
  let store = await prisma.store.findFirst();
  if (!store) {
    store = await prisma.store.create({data: {name: 'Loja Matriz OptiCore'}});
  }
  const member = await prisma.storeMember.upsert({
    where: {userId_storeId: {userId: admin.id, storeId: store.id}},
    update: {role: 'ADMIN', active: true},
    create: {userId: admin.id, storeId: store.id, role: 'ADMIN', active: true}
  });
  console.log('Loja e membro vinculados com sucesso:', store.name);
}
main().finally(() => prisma.$disconnect());
