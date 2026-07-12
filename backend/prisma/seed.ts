import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  // Limpar tabelas
  await prisma.prescription.deleteMany();
  await prisma.order.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.inventoryItem.deleteMany();

  // Cliente 1
  const c1 = await prisma.customer.create({
    data: {
      name: "João Carlos Almeida",
      email: "joao.almeida@email.com",
      phone: "(11) 98765-4321",
      age: 45,
      tags: JSON.stringify(["Multifocal", "Varilux", "Alto Risco de Perda"]),
      preferences: "Cliente muito exigente com espessura da lente. Gosta de armações de titânio (sem aro). Histórico de não adaptação com corredor curto.",
      prescriptions: {
        create: [
          {
            date: new Date("2023-05-12"),
            doctor: "Dr. Roberto Silva (CRM 12345)",
            expired: true,
            odSpherical: -2.50, odCylindrical: -1.00, odAxis: 180, odAddition: 2.00,
            oeSpherical: -2.75, oeCylindrical: -0.75, oeAxis: 175, oeAddition: 2.00
          },
          {
            date: new Date("2024-10-05"),
            doctor: "Dr. Roberto Silva (CRM 12345)",
            expired: false,
            odSpherical: -2.75, odCylindrical: -1.00, odAxis: 180, odAddition: 2.50,
            oeSpherical: -3.00, oeCylindrical: -0.75, oeAxis: 175, oeAddition: 2.50
          }
        ]
      },
      orders: {
        create: [
          {
            osNumber: "OS-2023-1045",
            date: new Date("2023-05-15"),
            product: "Armação Titânio + Lente Multifocal Freeform",
            value: 2850.00,
            status: "Entregue"
          },
          {
            osNumber: "OS-2024-3012",
            date: new Date("2024-10-06"),
            product: "Varilux X Series + Crizal Sapphire",
            value: 4100.00,
            status: "Em Produção"
          }
        ]
      }
    }
  });

  console.log("Database seeded com sucesso.");
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
