import { prisma } from '../src/prisma';
import { normalizePhone } from '../src/customer/customer.validation';

async function main() {
  const customers = await prisma.customer.findMany({
    include: {
      phoneReservation: true,
      timelineEvents: true,
      prescriptions: true,
      orders: true,
      appointments: true,
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
  const canonicalByPhone = new Map<string, string>();

  for (const customer of customers) {
    const phoneNormalized = normalizePhone(customer.phone);
    if (phoneNormalized) {
      await prisma.customer.update({ where: { id: customer.id }, data: { phoneNormalized } });
      if (!canonicalByPhone.has(phoneNormalized)) {
        canonicalByPhone.set(phoneNormalized, customer.id);
        if (!customer.phoneReservation) {
          await prisma.customerPhone.upsert({
            where: { phoneNormalized },
            create: { customerId: customer.id, phoneNormalized },
            update: {},
          });
        }
      }
    }

    const existingSources = new Set(customer.timelineEvents.map((event) => `${event.sourceType}:${event.sourceId}`));
    const events = [];
    if (!existingSources.has(`Customer:${customer.id}`)) {
      events.push({
        customerId: customer.id,
        type: 'customer',
        title: 'Cliente existente',
        summary: 'Registro importado para o novo dossiê.',
        sourceType: 'Customer',
        sourceId: customer.id,
        occurredAt: customer.createdAt,
      });
    }
    for (const prescription of customer.prescriptions) {
      if (existingSources.has(`Prescription:${prescription.id}`)) continue;
      events.push({
        customerId: customer.id,
        type: 'prescription',
        title: 'Receita registrada',
        summary: `Receita de ${prescription.doctor}.`,
        sourceType: 'Prescription',
        sourceId: prescription.id,
        occurredAt: prescription.date,
      });
    }
    for (const order of customer.orders) {
      if (existingSources.has(`Order:${order.id}`)) continue;
      events.push({
        customerId: customer.id,
        type: 'order',
        title: `OS ${order.osNumber}`,
        summary: order.product,
        status: order.status,
        sourceType: 'Order',
        sourceId: order.id,
        occurredAt: order.date,
      });
    }
    for (const appointment of customer.appointments) {
      if (existingSources.has(`Appointment:${appointment.id}`)) continue;
      events.push({
        customerId: customer.id,
        type: 'appointment',
        title: appointment.title,
        summary: `Agendamento: ${appointment.type}.`,
        status: appointment.status,
        sourceType: 'Appointment',
        sourceId: appointment.id,
        occurredAt: appointment.date,
      });
    }
    if (events.length) await prisma.customerTimelineEvent.createMany({ data: events });
  }

  console.log(`[CRM] ${customers.length} clientes processados.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());