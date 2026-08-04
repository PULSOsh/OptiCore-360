import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, PaymentMethod, SaleType, DevicePurpose, ServiceOrderWorkflow, ServiceOrderStatus, type Prisma } from '@opticore/database';
import { requireDevice } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { computeSaleTotals } from '../lib/sale-totals';
import { createDirectSale, CouponError, CreditError } from '../lib/sale-creation';

const devicePaymentSchema = z.object({
  method: z.nativeEnum(PaymentMethod),
  amount: z.number().min(0.01),
  installments: z.number().int().min(1).default(1),
});

const deviceSaleItemSchema = z.object({
  description: z.string().min(1),
  quantity: z.number().int().min(1).default(1),
  unitPrice: z.number().min(0),
  discount: z.number().min(0).default(0),
});

const createDeviceSaleSchema = z.object({
  customerId: z.string().uuid(),
  items: z.array(deviceSaleItemSchema).min(1),
  payments: z.array(devicePaymentSchema).default([]),
});

const createDeviceCustomerSchema = z.object({
  name: z.string().min(2),
  phone: z.string().optional(),
});

export async function devicePdvRoutes(app: FastifyInstance): Promise<void> {
  app.get('/device/customers', { preHandler: requireDevice }, async (request, reply) => {
    const device = request.currentDevice!;
    const { search } = request.query as { search?: string };

    const customers = await prisma.customer.findMany({
      where: {
        tenantId: device.tenantId,
        unitId: device.unitId,
        ...(search ? { name: { contains: search, mode: 'insensitive' as const } } : {}),
      },
      select: { id: true, name: true, phone: true },
      orderBy: { name: 'asc' },
      take: 20,
    });

    return reply.send({ customers });
  });

  app.post('/device/customers', { preHandler: requireDevice }, async (request, reply) => {
    const device = request.currentDevice!;
    const parsed = createDeviceCustomerSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const customer = await prisma.customer.create({
      data: {
        tenantId: device.tenantId,
        unitId: device.unitId,
        name: parsed.data.name,
        phone: parsed.data.phone,
      },
      select: { id: true, name: true, phone: true },
    });

    await writeAudit({
      tenantId: device.tenantId,
      unitId: device.unitId,
      action: 'customer.created_device',
      entity: 'Customer',
      entityId: customer.id,
      metadata: { deviceId: device.deviceId },
    });

    return reply.code(201).send({ customer });
  });

  app.post('/device/sales', { preHandler: requireDevice }, async (request, reply) => {
    const device = request.currentDevice!;
    if (device.purpose !== DevicePurpose.PDV_CONSERTO) {
      return reply.code(403).send({ error: 'dispositivo_sem_permissao' });
    }

    const parsed = createDeviceSaleSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }
    const { customerId, items, payments } = parsed.data;

    const customer = await prisma.customer.findFirst({
      where: { id: customerId, tenantId: device.tenantId, unitId: device.unitId },
    });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }

    let sale: Prisma.SaleGetPayload<{ include: { items: true; payments: true } }>;
    try {
      ({ sale } = await createDirectSale({
        tenantId: device.tenantId,
        unitId: device.unitId,
        customerId,
        type: SaleType.CONSERTO,
        items,
        payments,
      }));
    } catch (err) {
      if (err instanceof CouponError || err instanceof CreditError) {
        return reply.code(400).send({ error: err.code });
      }
      throw err;
    }

    await writeAudit({
      tenantId: device.tenantId,
      unitId: device.unitId,
      action: 'sale.created_device',
      entity: 'Sale',
      entityId: sale.id,
      metadata: { deviceId: device.deviceId },
    });

    const serviceOrder = await prisma.serviceOrder.create({
      data: {
        tenantId: device.tenantId,
        unitId: device.unitId,
        customerId,
        saleId: sale.id,
        workflow: ServiceOrderWorkflow.CONSERTO,
        status: ServiceOrderStatus.CONSERTANDO,
      },
    });

    await writeAudit({
      tenantId: device.tenantId,
      unitId: device.unitId,
      action: 'serviceorder.created_device',
      entity: 'ServiceOrder',
      entityId: serviceOrder.id,
      metadata: { deviceId: device.deviceId, saleId: sale.id },
    });

    return reply.code(201).send({ sale: { ...sale, ...computeSaleTotals(sale) }, serviceOrder });
  });
}
