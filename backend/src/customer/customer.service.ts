import { Prisma, type PrismaClient } from '@prisma/client';

import type { CreateCustomerInput } from './customer.types';
import { normalizePhone } from './customer.validation';
import { createTimelineEvent } from '../timeline/timeline.service';

const customerInclude = {
  address: true,
  opticalProfile: true,
  measurements: { orderBy: { date: 'desc' as const } },
  occurrences: { orderBy: { date: 'desc' as const } },
  prescriptions: { orderBy: { date: 'desc' as const } },
  orders: { orderBy: { date: 'desc' as const } },
  appointments: { orderBy: { date: 'desc' as const } },
  timelineEvents: {
    orderBy: [{ occurredAt: 'desc' as const }, { type: 'asc' as const }, { id: 'asc' as const }],
    take: 50,
  },
} satisfies Prisma.CustomerInclude;

type CustomerRecord = Prisma.CustomerGetPayload<{ include: typeof customerInclude }>;

export class CustomerConflictError extends Error {
  constructor(
    public readonly customerId: string,
    public readonly customerName: string,
  ) {
    super('WhatsApp já cadastrado.');
  }
}

export class CustomerNotFoundError extends Error {
  constructor() {
    super('Cliente não encontrado.');
  }
}

function parseTags(tags: string) {
  try {
    const value: unknown = JSON.parse(tags);
    return Array.isArray(value) ? value.filter((tag): tag is string => typeof tag === 'string') : [];
  } catch {
    return [];
  }
}

function calculateAge(birthDate?: string | null, legacyAge?: number | null) {
  if (!birthDate) return legacyAge ?? null;
  const [year, month, day] = birthDate.split('-').map(Number);
  if (!year || !month || !day) return legacyAge ?? null;
  const today = new Date();
  let age = today.getFullYear() - year;
  const beforeBirthday = today.getMonth() + 1 < month
    || (today.getMonth() + 1 === month && today.getDate() < day);
  if (beforeBirthday) age -= 1;
  return age;
}

function serializeCustomer(customer: CustomerRecord) {
  const now = new Date();
  const currentPrescription = customer.prescriptions.find((prescription) => (
    !prescription.expired && (!prescription.validUntil || prescription.validUntil >= now)
  ));
  const nextReturn = customer.appointments
    .filter((appointment) => (
      appointment.date >= now
      && appointment.type.toLowerCase().includes('retorno')
      && !appointment.status.toLowerCase().includes('cancel')
    ))
    .sort((left, right) => left.date.getTime() - right.date.getTime())[0] ?? null;

  return {
    ...customer,
    tags: parseTags(customer.tags),
    age: calculateAge(customer.birthDate, customer.age),
    indicators: {
      lastPurchase: customer.orders[0] ?? null,
      lastPrescription: customer.prescriptions[0] ?? null,
      currentGrade: currentPrescription ?? null,
      nextReturn,
    },
    timeline: {
      items: customer.timelineEvents,
      nextCursor: null,
    },
  };
}

export async function listCustomers(prisma: PrismaClient, page: number = 1, limit: number = 20, search?: string) {
  const skip = (page - 1) * limit;
  const take = limit;
  
  const where = search ? {
    OR: [
      { name: { contains: search, mode: 'insensitive' as const } },
      { phone: { contains: search, mode: 'insensitive' as const } },
      { document: { contains: search, mode: 'insensitive' as const } },
    ]
  } : {};

  const [total, customers] = await Promise.all([
    prisma.customer.count({ where }),
    prisma.customer.findMany({
      where,
      skip,
      take,
      include: {
        address: true,
        opticalProfile: true,
        prescriptions: true,
        orders: true,
        appointments: true,
        measurements: true,
        occurrences: true,
      },
      orderBy: { createdAt: 'desc' },
    })
  ]);

  return {
    data: customers.map((customer) => ({
      ...customer,
      tags: parseTags(customer.tags),
      age: calculateAge(customer.birthDate, customer.age),
    })),
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  };
}

export async function getCustomerDossier(prisma: PrismaClient, customerId: string) {
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    include: customerInclude,
  });
  if (!customer) throw new CustomerNotFoundError();
  return serializeCustomer(customer);
}

export async function findCustomerByPhone(prisma: PrismaClient, phone: string) {
  const phoneNormalized = normalizePhone(phone);
  if (!phoneNormalized) return null;
  const reservation = await prisma.customerPhone.findUnique({
    where: { phoneNormalized },
    include: { customer: true },
  });
  if (reservation) return reservation.customer;
  return prisma.customer.findFirst({ where: { phoneNormalized, deletedAt: null } });
}

export async function createCustomerRecord(prisma: PrismaClient, input: CreateCustomerInput) {
  return prisma.$transaction(async (transaction) => {
    const existing = await transaction.customerPhone.findUnique({
      where: { phoneNormalized: input.personal.phoneNormalized },
      include: { customer: true },
    });
    if (existing) throw new CustomerConflictError(existing.customer.id, existing.customer.name);

    const customer = await transaction.customer.create({
      data: {
        name: input.personal.name,
        phone: input.personal.phone,
        phoneNormalized: input.personal.phoneNormalized,
        tags: JSON.stringify(input.personal.tags),
        ...(input.personal.email ? { email: input.personal.email } : {}),
        ...(input.personal.cpf ? { cpf: input.personal.cpf } : {}),
        ...(input.personal.birthDate ? { birthDate: input.personal.birthDate } : {}),
        ...(input.personal.gender ? { gender: input.personal.gender } : {}),
        ...(input.personal.age !== undefined ? { age: input.personal.age } : {}),
        ...(input.personal.preferences ? { preferences: input.personal.preferences } : {}),
      },
    });

    await transaction.customerPhone.create({
      data: { customerId: customer.id, phoneNormalized: input.personal.phoneNormalized },
    });

    if (input.address) {
      await transaction.customerAddress.create({
        data: {
          customerId: customer.id,
          cep: input.address.cep,
          number: input.address.number,
          ...(input.address.street ? { street: input.address.street } : {}),
          ...(input.address.complement ? { complement: input.address.complement } : {}),
          ...(input.address.neighborhood ? { neighborhood: input.address.neighborhood } : {}),
          ...(input.address.city ? { city: input.address.city } : {}),
          ...(input.address.state ? { state: input.address.state } : {}),
        },
      });
    }

    await createTimelineEvent(transaction, {
      customerId: customer.id,
      type: 'customer',
      title: 'Cliente cadastrado',
      summary: input.legacy ? 'Cadastro legado atualizado.' : 'Cadastro guiado concluído.',
      sourceType: 'Customer',
      sourceId: customer.id,
    });

    const created = await transaction.customer.findUnique({
      where: { id: customer.id },
      include: customerInclude,
    });
    if (!created) throw new CustomerNotFoundError();
    return serializeCustomer(created);
  });
}

export async function updateCustomerRecord(
  prisma: PrismaClient,
  customerId: string,
  input: CreateCustomerInput,
) {
  return prisma.$transaction(async (transaction) => {
    const current = await transaction.customer.findUnique({
      where: { id: customerId },
      include: { phoneReservation: true },
    });
    if (!current || current.deletedAt) throw new CustomerNotFoundError();

    if (current.phoneNormalized !== input.personal.phoneNormalized) {
      const conflict = await transaction.customerPhone.findUnique({
        where: { phoneNormalized: input.personal.phoneNormalized },
        include: { customer: true },
      });
      if (conflict && conflict.customerId !== customerId) {
        throw new CustomerConflictError(conflict.customer.id, conflict.customer.name);
      }
      if (current.phoneReservation) {
        await transaction.customerPhone.update({
          where: { customerId },
          data: { phoneNormalized: input.personal.phoneNormalized },
        });
      } else {
        await transaction.customerPhone.create({
          data: { customerId, phoneNormalized: input.personal.phoneNormalized },
        });
      }
    }

    await transaction.customer.update({
      where: { id: customerId },
      data: {
        name: input.personal.name,
        phone: input.personal.phone,
        phoneNormalized: input.personal.phoneNormalized,
        email: input.personal.email ?? null,
        cpf: input.personal.cpf ?? null,
        birthDate: input.personal.birthDate ?? null,
        gender: input.personal.gender ?? null,
        age: input.personal.age ?? null,
        tags: JSON.stringify(input.personal.tags),
        preferences: input.personal.preferences ?? null,
      },
    });

    if (input.address) {
      await transaction.customerAddress.upsert({
        where: { customerId },
        create: {
          customerId,
          cep: input.address.cep,
          number: input.address.number,
          street: input.address.street ?? null,
          complement: input.address.complement ?? null,
          neighborhood: input.address.neighborhood ?? null,
          city: input.address.city ?? null,
          state: input.address.state ?? null,
        },
        update: {
          cep: input.address.cep,
          number: input.address.number,
          street: input.address.street ?? null,
          complement: input.address.complement ?? null,
          neighborhood: input.address.neighborhood ?? null,
          city: input.address.city ?? null,
          state: input.address.state ?? null,
        },
      });
    }

    await createTimelineEvent(transaction, {
      customerId,
      type: 'customer_update',
      title: 'Cadastro atualizado',
      summary: 'Dados pessoais ou endereço atualizados.',
      sourceType: 'Customer',
      sourceId: customerId,
    });

    const updated = await transaction.customer.findUnique({
      where: { id: customerId },
      include: customerInclude,
    });
    if (!updated) throw new CustomerNotFoundError();
    return serializeCustomer(updated);
  });
}


export async function archiveCustomerRecord(prisma: PrismaClient, customerId: string) {
  const customer = await prisma.customer.findFirst({
    where: { id: customerId, deletedAt: null },
    select: { id: true },
  });
  if (!customer) throw new CustomerNotFoundError();
  await prisma.customer.update({
    where: { id: customerId },
    data: { deletedAt: new Date() },
  });
}