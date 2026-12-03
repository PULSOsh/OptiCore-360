import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, Prisma, SaleType, ServiceOrderStatus, ServiceOrderWorkflow } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';

const MONTAGEM_STAGES: ServiceOrderStatus[] = [
  ServiceOrderStatus.AGUARDANDO_LABORATORIO,
  ServiceOrderStatus.EM_MONTAGEM,
  ServiceOrderStatus.CONFERENCIA,
  ServiceOrderStatus.PRONTO_ENTREGA,
  ServiceOrderStatus.ENTREGUE,
];

const CONSERTO_STAGES: ServiceOrderStatus[] = [
  ServiceOrderStatus.CONSERTANDO,
  ServiceOrderStatus.FINALIZANDO,
  ServiceOrderStatus.ENTREGUE,
];

const GLASSES_PARTS = [
  'ARO_DIREITO',
  'ARO_ESQUERDO',
  'PONTE',
  'PLAQUETA_DIREITA',
  'PLAQUETA_ESQUERDA',
  'DOBRADICA_DIREITA',
  'DOBRADICA_ESQUERDA',
  'HASTE_DIREITA',
  'HASTE_ESQUERDA',
] as const;

const createServiceOrderSchema = z.object({
  expectedDate: z.string().datetime().optional(),
  notes: z.string().optional(),
  brokenPart: z.enum(GLASSES_PARTS).optional(),
});
const createManufacturingSheetSchema = z.object({
  prescriptionId: z.string().uuid(),
  frameId: z.string().uuid(),
  measurementId: z.string().uuid(),
  saleId: z.string().uuid().optional(),
  expectedDate: z.string().datetime(),
  notes: z.string().trim().max(2000).optional(),
});

const updateManufacturingSheetSchema = z.object({
  prescriptionId: z.string().uuid(),
  frameId: z.string().uuid(),
  measurementId: z.string().uuid(),
  saleId: z.string().uuid().nullable().optional(),
  expectedDate: z.string().datetime().nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

const archiveManufacturingSheetSchema = z.object({
  archived: z.boolean(),
});

const updateServiceOrderSchema = z.object({
  notes: z.string().nullable().optional(),
  resolutionNotes: z.string().nullable().optional(),
  brokenPart: z.enum(GLASSES_PARTS).nullable().optional(),
  laboratory: z.string().trim().max(160).nullable().optional(),
  professional: z.string().trim().max(160).nullable().optional(),
  drawer: z.string().trim().max(80).nullable().optional(),
  expectedDate: z.string().datetime().nullable().optional(),
});

const updateStatusSchema = z.object({
  status: z.nativeEnum(ServiceOrderStatus),
});

const manufacturingSheetInclude = {
  prescription: true,
  frame: true,
  measurement: true,
  sale: { include: { items: { include: { measurement: true } } } },
  items: true,
} as const;

const activeManufacturingSheetWhere = (id: string, tenantId: string) => ({
  id,
  tenantId,
  source: 'FABRICACAO',
  status: {
    in: [
      ServiceOrderStatus.AGUARDANDO_LABORATORIO,
      ServiceOrderStatus.EM_MONTAGEM,
      ServiceOrderStatus.CONFERENCIA,
      ServiceOrderStatus.PRONTO_ENTREGA,
    ],
  },
});

function isManufacturingConflict(error: unknown): boolean {
  return error instanceof Error && error.message === 'manufacturing_sheet_conflict';
}

export async function serviceOrderRoutes(app: FastifyInstance): Promise<void> {
  app.get('/service-orders', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = user.memberships
      .filter((m) => hasPermission(user, m.unitId, 'serviceorder.view'))
      .map((m) => m.unitId);
    if (unitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { workflow } = request.query as { workflow?: string };
    const workflowFilter =
      workflow === ServiceOrderWorkflow.CONSERTO
        ? ServiceOrderWorkflow.CONSERTO
        : workflow === ServiceOrderWorkflow.MONTAGEM
          ? ServiceOrderWorkflow.MONTAGEM
          : undefined;

    const serviceOrders = await prisma.serviceOrder.findMany({
      where: {
        tenantId: user.tenantId,
        unitId: { in: unitIds },
        status: { not: ServiceOrderStatus.CANCELADA },
        archivedAt: null,
        ...(workflowFilter ? { workflow: workflowFilter } : {}),
      },
      include: {
        sale: { include: { items: { include: { measurement: true } } } },
        prescription: true,
        frame: true,
        measurement: true,
        items: true,
        customer: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({ serviceOrders });
  });

  app.get('/customers/:customerId/service-orders', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { customerId } = request.params as { customerId: string };

    const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'serviceorder.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const serviceOrders = await prisma.serviceOrder.findMany({
      where: { customerId, tenantId: user.tenantId },
      include: manufacturingSheetInclude,
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({ serviceOrders });
  });

  app.post('/customers/:customerId/manufacturing-sheets', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { customerId } = request.params as { customerId: string };
    const parsed = createManufacturingSheetSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'serviceorder.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const prescription = await prisma.prescription.findFirst({
      where: { id: parsed.data.prescriptionId, customerId, tenantId: user.tenantId },
    });
    if (!prescription) {
      return reply.code(400).send({ error: 'receita_invalida' });
    }

    const frame = await prisma.frame.findFirst({
      where: { id: parsed.data.frameId, tenantId: user.tenantId },
    });
    if (!frame) {
      return reply.code(400).send({ error: 'armacao_invalida' });
    }
    if (!hasPermission(user, frame.unitId, 'frame.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    if (frame.unitId !== customer.unitId) {
      return reply.code(400).send({
        error: 'unidade_incompativel',
        message: 'A armação precisa pertencer à mesma unidade do cliente e da ficha de confecção.',
      });
    }

    const measurement = await prisma.measurement.findFirst({
      where: { id: parsed.data.measurementId, customerId, tenantId: user.tenantId },
    });
    if (!measurement) {
      return reply.code(400).send({ error: 'medida_invalida' });
    }
    if (measurement.frameId !== frame.id) {
      return reply.code(400).send({ error: 'medida_armacao_incompativel' });
    }

    let sale: { id: string; customerId: string; unitId: string } | null = null;
    if (parsed.data.saleId) {
      sale = await prisma.sale.findFirst({
        where: { id: parsed.data.saleId, customerId, tenantId: user.tenantId },
        select: { id: true, customerId: true, unitId: true },
      });
      if (!sale) {
        return reply.code(400).send({ error: 'compra_invalida' });
      }
      if (sale.unitId !== customer.unitId) {
        return reply.code(400).send({
          error: 'unidade_incompativel',
          message: 'A compra precisa pertencer à mesma unidade do cliente e da ficha de confecção.',
        });
      }
      const existing = await prisma.serviceOrder.findUnique({ where: { saleId: sale.id } });
      if (existing) {
        return reply.code(409).send({ error: 'ordem_ja_existe' });
      }
    }

    const { expectedDate, notes } = parsed.data;
    const serviceOrder = await prisma.$transaction(async (tx) => {
      const created = await tx.serviceOrder.create({
        data: {
          tenantId: user.tenantId,
          unitId: customer.unitId,
          customerId,
          saleId: sale?.id,
          prescriptionId: prescription.id,
          frameId: frame.id,
          measurementId: measurement.id,
          source: 'FABRICACAO',
          workflow: ServiceOrderWorkflow.MONTAGEM,
          status: ServiceOrderStatus.AGUARDANDO_LABORATORIO,
          openedAt: new Date(),
          expectedDate: expectedDate ? new Date(expectedDate) : undefined,
          notes,
        },
        include: manufacturingSheetInclude,
      });
      await writeAudit({
        tenantId: user.tenantId,
        userId: user.id,
        unitId: customer.unitId,
        action: 'manufacturing_sheet.created',
        entity: 'ServiceOrder',
        entityId: created.id,
        metadata: { customerId, prescriptionId: prescription.id, frameId: frame.id, measurementId: measurement.id, saleId: sale?.id ?? null },
      }, tx);
      return created;
    }).catch((error: unknown) => {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return null;
      throw error;
    });

    if (!serviceOrder) return reply.code(409).send({ error: 'ordem_ja_existe' });

    return reply.code(201).send({ serviceOrder });
  });

  app.patch('/service-orders/:id/manufacturing-sheet', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateManufacturingSheetSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const serviceOrder = await prisma.serviceOrder.findFirst({
      where: { id, tenantId: user.tenantId, source: 'FABRICACAO' },
    });
    if (!serviceOrder) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, serviceOrder.unitId, 'serviceorder.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    if (serviceOrder.status === ServiceOrderStatus.ENTREGUE || serviceOrder.status === ServiceOrderStatus.CANCELADA) {
      return reply.code(409).send({ error: 'os_terminal', message: 'Fichas de OS entregues ou canceladas não podem ser alteradas.' });
    }
    if (serviceOrder.archivedAt) {
      return reply.code(409).send({ error: 'os_arquivada', message: 'Fichas arquivadas não podem ser alteradas.' });
    }

    const prescription = await prisma.prescription.findFirst({
      where: { id: parsed.data.prescriptionId, customerId: serviceOrder.customerId, tenantId: user.tenantId },
    });
    if (!prescription) {
      return reply.code(400).send({ error: 'receita_invalida' });
    }

    const frame = await prisma.frame.findFirst({
      where: { id: parsed.data.frameId, tenantId: user.tenantId },
    });
    if (!frame) {
      return reply.code(400).send({ error: 'armacao_invalida' });
    }
    if (!hasPermission(user, frame.unitId, 'frame.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    if (frame.unitId !== serviceOrder.unitId) {
      return reply.code(400).send({
        error: 'unidade_incompativel',
        message: 'A armação precisa pertencer à mesma unidade da OS e da ficha de confecção.',
      });
    }

    const measurement = await prisma.measurement.findFirst({
      where: { id: parsed.data.measurementId, customerId: serviceOrder.customerId, tenantId: user.tenantId },
    });
    if (!measurement) {
      return reply.code(400).send({ error: 'medida_invalida' });
    }
    if (measurement.frameId !== frame.id) {
      return reply.code(400).send({ error: 'medida_armacao_incompativel' });
    }

    let sale: { id: string; customerId: string; unitId: string } | null = null;
    if (parsed.data.saleId) {
      sale = await prisma.sale.findFirst({
        where: { id: parsed.data.saleId, customerId: serviceOrder.customerId, tenantId: user.tenantId },
        select: { id: true, customerId: true, unitId: true },
      });
      if (!sale) {
        return reply.code(400).send({ error: 'compra_invalida' });
      }
      if (sale.unitId !== serviceOrder.unitId) {
        return reply.code(400).send({
          error: 'unidade_incompativel',
          message: 'A compra precisa pertencer à mesma unidade da OS e da ficha de confecção.',
        });
      }
      const existing = await prisma.serviceOrder.findUnique({ where: { saleId: sale.id } });
      if (existing && existing.id !== id) {
        return reply.code(409).send({ error: 'ordem_ja_existe' });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const changed = await tx.serviceOrder.updateMany({
        where: { ...activeManufacturingSheetWhere(id, user.tenantId), archivedAt: null },
        data: {
          prescriptionId: prescription.id,
          frameId: frame.id,
          measurementId: measurement.id,
          ...(parsed.data.saleId !== undefined ? { saleId: sale?.id ?? null } : {}),
          ...(parsed.data.expectedDate !== undefined
            ? { expectedDate: parsed.data.expectedDate ? new Date(parsed.data.expectedDate) : null }
            : {}),
          ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
        },
      });
      if (changed.count !== 1) throw new Error('manufacturing_sheet_conflict');
      const current = await tx.serviceOrder.findUnique({ where: { id }, include: manufacturingSheetInclude });
      if (!current) throw new Error('manufacturing_sheet_conflict');
      await writeAudit({
        tenantId: user.tenantId,
        userId: user.id,
        unitId: serviceOrder.unitId,
        action: 'manufacturing_sheet.updated',
        entity: 'ServiceOrder',
        entityId: id,
        metadata: {
          prescriptionId: prescription.id,
          frameId: frame.id,
          measurementId: measurement.id,
          saleId: parsed.data.saleId === undefined ? serviceOrder.saleId : sale?.id ?? null,
        },
      }, tx);
      return current;
    }).catch((error: unknown) => {
      if (isManufacturingConflict(error)) return null;
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2003'].includes(error.code)) return null;
      throw error;
    });

    if (!updated) return reply.code(409).send({ error: 'atualizacao_concorrente' });

    return reply.send({ serviceOrder: updated });
  });

  app.patch('/service-orders/:id/manufacturing-sheet/archive', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = archiveManufacturingSheetSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const serviceOrder = await prisma.serviceOrder.findFirst({
      where: { id, tenantId: user.tenantId, source: 'FABRICACAO' },
    });
    if (!serviceOrder) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, serviceOrder.unitId, 'serviceorder.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    if (serviceOrder.status === ServiceOrderStatus.ENTREGUE || serviceOrder.status === ServiceOrderStatus.CANCELADA) {
      return reply.code(409).send({ error: 'os_terminal', message: 'Fichas de OS entregues ou canceladas não podem ser arquivadas ou desarquivadas.' });
    }

    if (parsed.data.archived === Boolean(serviceOrder.archivedAt)) {
      return reply.code(409).send({ error: 'atualizacao_concorrente' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const changed = await tx.serviceOrder.updateMany({
        where: {
          ...activeManufacturingSheetWhere(id, user.tenantId),
          archivedAt: parsed.data.archived ? null : { not: null },
        },
        data: { archivedAt: parsed.data.archived ? new Date() : null },
      });
      if (changed.count !== 1) throw new Error('manufacturing_sheet_conflict');
      const current = await tx.serviceOrder.findUnique({ where: { id }, include: manufacturingSheetInclude });
      if (!current) throw new Error('manufacturing_sheet_conflict');
      await writeAudit({
        tenantId: user.tenantId,
        userId: user.id,
        unitId: serviceOrder.unitId,
        action: parsed.data.archived ? 'manufacturing_sheet.archived' : 'manufacturing_sheet.unarchived',
        entity: 'ServiceOrder',
        entityId: id,
      }, tx);
      return current;
    }).catch((error: unknown) => {
      if (isManufacturingConflict(error)) return null;
      throw error;
    });

    if (!updated) return reply.code(409).send({ error: 'atualizacao_concorrente' });

    return reply.send({ serviceOrder: updated });
  });

  app.delete('/service-orders/:id/manufacturing-sheet', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const serviceOrder = await prisma.serviceOrder.findFirst({
      where: { id, tenantId: user.tenantId, source: 'FABRICACAO' },
    });
    if (!serviceOrder) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, serviceOrder.unitId, 'serviceorder.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    if (serviceOrder.status === ServiceOrderStatus.ENTREGUE || serviceOrder.status === ServiceOrderStatus.CANCELADA) {
      return reply.code(409).send({ error: 'os_terminal', message: 'Fichas de OS entregues ou canceladas não podem ser excluídas.' });
    }
    if (serviceOrder.archivedAt) {
      return reply.code(409).send({ error: 'os_arquivada', message: 'Fichas arquivadas não podem ser excluídas.' });
    }

    const deleted = await prisma.$transaction(async (tx) => {
      const removed = await tx.serviceOrder.deleteMany({
        where: { ...activeManufacturingSheetWhere(id, user.tenantId), archivedAt: null },
      });
      if (removed.count !== 1) throw new Error('manufacturing_sheet_conflict');
      await writeAudit({
        tenantId: user.tenantId,
        userId: user.id,
        unitId: serviceOrder.unitId,
        action: 'manufacturing_sheet.deleted',
        entity: 'ServiceOrder',
        entityId: id,
        metadata: { customerId: serviceOrder.customerId },
      }, tx);
      return true;
    }).catch((error: unknown) => {
      if (isManufacturingConflict(error)) return false;
      throw error;
    });

    if (!deleted) return reply.code(409).send({ error: 'atualizacao_concorrente' });

    return reply.send({ deleted: true });
  });

  app.get('/service-orders/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const serviceOrder = await prisma.serviceOrder.findFirst({
      where: { id, tenantId: user.tenantId },
      include: {
        sale: { include: { items: { include: { measurement: true } }, payments: true } },
        prescription: true,
        frame: true,
        measurement: true,
        items: true,
        customer: { select: { id: true, name: true, phone: true, email: true } },
      },
    });
    if (!serviceOrder) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, serviceOrder.unitId, 'serviceorder.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    return reply.send({ serviceOrder });
  });

  app.post('/sales/:id/service-orders', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = createServiceOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const sale = await prisma.sale.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!sale) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, sale.unitId, 'serviceorder.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const existing = await prisma.serviceOrder.findUnique({ where: { saleId: sale.id } });
    if (existing) {
      return reply.code(409).send({ error: 'ordem_ja_existe' });
    }

    const { expectedDate, notes, brokenPart } = parsed.data;
    const isConserto = sale.type === SaleType.CONSERTO;

    const serviceOrder = await prisma.serviceOrder.create({
      data: {
        tenantId: user.tenantId,
        unitId: sale.unitId,
        customerId: sale.customerId,
        saleId: sale.id,
        workflow: isConserto ? ServiceOrderWorkflow.CONSERTO : ServiceOrderWorkflow.MONTAGEM,
        status: isConserto ? ServiceOrderStatus.CONSERTANDO : ServiceOrderStatus.AGUARDANDO_LABORATORIO,
        expectedDate: expectedDate ? new Date(expectedDate) : undefined,
        notes,
        brokenPart: isConserto ? brokenPart : undefined,
      },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: sale.unitId,
      action: 'serviceorder.created',
      entity: 'ServiceOrder',
      entityId: serviceOrder.id,
      metadata: { saleId: sale.id },
    });

    return reply.code(201).send({ serviceOrder });
  });

  app.patch('/service-orders/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateServiceOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const serviceOrder = await prisma.serviceOrder.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!serviceOrder) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, serviceOrder.unitId, 'serviceorder.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    if (serviceOrder.status === ServiceOrderStatus.ENTREGUE || serviceOrder.status === ServiceOrderStatus.CANCELADA) {
      return reply.code(409).send({ error: 'os_terminal', message: 'OS entregues ou canceladas não podem ser alteradas.' });
    }
    if (serviceOrder.archivedAt) {
      return reply.code(409).send({ error: 'os_arquivada', message: 'OS arquivadas não podem ser alteradas.' });
    }

    const changed: Record<string, { from: unknown; to: unknown }> = {};
    const fields = ['notes', 'resolutionNotes', 'brokenPart', 'laboratory', 'professional', 'drawer', 'expectedDate'] as const;
    for (const field of fields) {
      if (parsed.data[field] !== undefined) {
        const before = serviceOrder[field];
        const after = field === 'expectedDate' && parsed.data[field] ? new Date(parsed.data[field] as string).toISOString() : parsed.data[field];
        const beforeValue = before instanceof Date ? before.toISOString() : before;
        if (beforeValue !== after) changed[field] = { from: beforeValue, to: after };
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const updatedCount = await tx.serviceOrder.updateMany({
        where: {
          id,
          tenantId: user.tenantId,
          status: { notIn: [ServiceOrderStatus.ENTREGUE, ServiceOrderStatus.CANCELADA] },
          archivedAt: null,
        },
        data: {
          ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
          ...(parsed.data.resolutionNotes !== undefined ? { resolutionNotes: parsed.data.resolutionNotes } : {}),
          ...(parsed.data.brokenPart !== undefined ? { brokenPart: parsed.data.brokenPart } : {}),
          ...(parsed.data.laboratory !== undefined ? { laboratory: parsed.data.laboratory } : {}),
          ...(parsed.data.professional !== undefined ? { professional: parsed.data.professional } : {}),
          ...(parsed.data.drawer !== undefined ? { drawer: parsed.data.drawer } : {}),
          ...(parsed.data.expectedDate !== undefined
            ? { expectedDate: parsed.data.expectedDate ? new Date(parsed.data.expectedDate) : null }
            : {}),
        },
      });
      if (updatedCount.count !== 1) {
        throw new Error('serviceorder_update_conflict');
      }
      const current = await tx.serviceOrder.findUnique({ where: { id } });
      if (!current) throw new Error('serviceorder_update_conflict');
      await writeAudit({
        tenantId: user.tenantId,
        userId: user.id,
        unitId: serviceOrder.unitId,
        action: 'serviceorder.updated',
        entity: 'ServiceOrder',
        entityId: id,
        metadata: { changed },
      }, tx);
      return current;
    }).catch((error: unknown) => {
      if (error instanceof Error && error.message === 'serviceorder_update_conflict') {
        return null;
      }
      throw error;
    });

    if (!updated) {
      return reply.code(409).send({ error: 'atualizacao_concorrente' });
    }

    return reply.send({ serviceOrder: updated });
  });

  app.patch('/service-orders/:id/status', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }

    const serviceOrder = await prisma.serviceOrder.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!serviceOrder) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, serviceOrder.unitId, 'serviceorder.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { status } = parsed.data;
    const validStages = serviceOrder.workflow === ServiceOrderWorkflow.CONSERTO ? CONSERTO_STAGES : MONTAGEM_STAGES;
    if (status !== ServiceOrderStatus.CANCELADA && !validStages.includes(status)) {
      return reply.code(400).send({ error: 'estagio_invalido_para_fluxo' });
    }

    if (serviceOrder.status === ServiceOrderStatus.ENTREGUE) {
      return reply.code(409).send({ error: 'os_entregue' });
    }
    if (serviceOrder.status === ServiceOrderStatus.CANCELADA) {
      return reply.code(409).send({ error: 'os_cancelada' });
    }
    if (serviceOrder.archivedAt) {
      return reply.code(409).send({ error: 'os_arquivada', message: 'OS arquivadas não podem mudar de etapa.' });
    }
    if (status === serviceOrder.status) {
      return reply.code(400).send({ error: 'estagio_atual' });
    }

    if (status !== ServiceOrderStatus.CANCELADA) {
      const currentIndex = validStages.indexOf(serviceOrder.status);
      const nextStatus = currentIndex >= 0 ? validStages[currentIndex + 1] : undefined;
      if (nextStatus !== status) {
        if (serviceOrder.workflow === ServiceOrderWorkflow.MONTAGEM && status === ServiceOrderStatus.ENTREGUE) {
          return reply.code(400).send({ error: 'entrega_antes_de_pronto' });
        }
        return reply.code(400).send({ error: 'salto_de_etapa', expected: nextStatus ?? null });
      }
      if (
        serviceOrder.workflow === ServiceOrderWorkflow.MONTAGEM &&
        serviceOrder.status === ServiceOrderStatus.AGUARDANDO_LABORATORIO &&
        !serviceOrder.expectedDate
      ) {
        return reply.code(400).send({ error: 'prazo_nao_informado' });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const updatedCount = await tx.serviceOrder.updateMany({
        where: { id, tenantId: user.tenantId, status: serviceOrder.status, archivedAt: null },
        data: {
          status,
          deliveredAt: status === ServiceOrderStatus.ENTREGUE ? new Date() : serviceOrder.deliveredAt,
        },
      });
      if (updatedCount.count !== 1) {
        throw new Error('serviceorder_status_conflict');
      }
      const current = await tx.serviceOrder.findUnique({ where: { id } });
      if (!current) throw new Error('serviceorder_status_conflict');
      await writeAudit({
        tenantId: user.tenantId,
        userId: user.id,
        unitId: serviceOrder.unitId,
        action: 'serviceorder.status_changed',
        entity: 'ServiceOrder',
        entityId: id,
        metadata: { from: serviceOrder.status, to: status, operationalChanges: {} },
      }, tx);
      return current;
    }).catch((error: unknown) => {
      if (error instanceof Error && error.message === 'serviceorder_status_conflict') {
        return null;
      }
      throw error;
    });

    if (!updated) {
      return reply.code(409).send({ error: 'transicao_concorrente' });
    }

    return reply.send({ serviceOrder: updated });
  });
}
