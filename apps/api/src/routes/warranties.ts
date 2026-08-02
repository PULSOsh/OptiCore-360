import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, WarrantyType, WarrantyStatus } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { sendEmail, warrantyUpdateEmailTemplate } from '../lib/email';
import { createNotification } from '../lib/notifications';

const WARRANTY_STATUS_LABEL: Record<string, string> = {
  ABERTA: 'Aberta',
  EM_ANALISE: 'Em análise',
  APROVADA: 'Aprovada',
  RECUSADA: 'Recusada',
  CONCLUIDA: 'Concluída',
};

const createWarrantySchema = z.object({
  type: z.nativeEnum(WarrantyType),
  description: z.string().min(1),
});

const updateStatusSchema = z.object({
  status: z.nativeEnum(WarrantyStatus),
  resolution: z.string().optional(),
});

export async function warrantyRoutes(app: FastifyInstance): Promise<void> {
  app.get('/customers/:customerId/warranties', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { customerId } = request.params as { customerId: string };

    const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'warranty.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const warranties = await prisma.warranty.findMany({
      where: { customerId, tenantId: user.tenantId },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({ warranties });
  });

  app.post('/sales/:id/warranties', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = createWarrantySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const sale = await prisma.sale.findFirst({ where: { id, tenantId: user.tenantId }, include: { customer: true } });
    if (!sale) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, sale.unitId, 'warranty.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { type, description } = parsed.data;
    const warranty = await prisma.warranty.create({
      data: {
        tenantId: user.tenantId,
        unitId: sale.unitId,
        customerId: sale.customerId,
        saleId: sale.id,
        type,
        description,
      },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: sale.unitId,
      action: 'warranty.created',
      entity: 'Warranty',
      entityId: warranty.id,
      metadata: { saleId: sale.id, type },
    });

    await createNotification({
      tenantId: user.tenantId,
      unitId: sale.unitId,
      type: 'GARANTIA_ABERTA',
      title: 'Garantia aberta',
      message: `${sale.customer.name} abriu uma solicitação de garantia.`,
      link: `/dashboard/clientes/${sale.customerId}`,
    });

    return reply.code(201).send({ warranty });
  });

  app.patch('/warranties/:id/status', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }

    const warranty = await prisma.warranty.findFirst({
      where: { id, tenantId: user.tenantId },
      include: { customer: true },
    });
    if (!warranty) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, warranty.unitId, 'warranty.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { status, resolution } = parsed.data;
    const updated = await prisma.warranty.update({
      where: { id },
      data: {
        status,
        resolution: resolution ?? warranty.resolution,
        resolvedAt: status === WarrantyStatus.CONCLUIDA ? new Date() : warranty.resolvedAt,
      },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: warranty.unitId,
      action: 'warranty.status_changed',
      entity: 'Warranty',
      entityId: id,
      metadata: { from: warranty.status, to: status },
    });

    if (status !== warranty.status && warranty.customer.email) {
      const tenant = await prisma.tenant.findUnique({ where: { id: user.tenantId }, select: { name: true } });
      await sendEmail({
        to: warranty.customer.email,
        subject: 'Atualização da sua garantia',
        html: warrantyUpdateEmailTemplate(
          warranty.customer.name,
          tenant?.name ?? '',
          WARRANTY_STATUS_LABEL[status] ?? status,
          updated.resolution,
        ),
      });
    }

    return reply.send({ warranty: updated });
  });
}
