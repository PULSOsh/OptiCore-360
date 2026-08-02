import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, FrameStatus, FrameTransferStatus } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { createNotification } from '../lib/notifications';

const createTransferSchema = z.object({
  toUnitId: z.string().uuid(),
  notes: z.string().optional(),
});

export async function frameTransferRoutes(app: FastifyInstance): Promise<void> {
  app.get('/frame-transfers', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = user.memberships.filter((m) => hasPermission(user, m.unitId, 'frame.view')).map((m) => m.unitId);
    if (unitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const transfers = await prisma.frameTransfer.findMany({
      where: {
        tenantId: user.tenantId,
        status: FrameTransferStatus.EM_TRANSITO,
        OR: [{ fromUnitId: { in: unitIds } }, { toUnitId: { in: unitIds } }],
      },
      include: { frame: true, fromUnit: true, toUnit: true },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({ transfers });
  });

  app.post('/frames/:id/transfers', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = createTransferSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const frame = await prisma.frame.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!frame) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, frame.unitId, 'frame.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }
    if (frame.status !== FrameStatus.DISPONIVEL) {
      return reply.code(409).send({ error: 'armacao_nao_disponivel' });
    }

    const { toUnitId, notes } = parsed.data;
    if (toUnitId === frame.unitId) {
      return reply.code(400).send({ error: 'mesma_unidade' });
    }

    const destinationUnit = await prisma.unit.findFirst({ where: { id: toUnitId, tenantId: user.tenantId } });
    if (!destinationUnit) {
      return reply.code(404).send({ error: 'unidade_destino_nao_encontrada' });
    }

    const transfer = await prisma.$transaction(async (tx) => {
      const created = await tx.frameTransfer.create({
        data: {
          tenantId: user.tenantId,
          frameId: frame.id,
          fromUnitId: frame.unitId,
          toUnitId,
          notes,
          requestedByUserId: user.id,
        },
      });

      await tx.frame.update({ where: { id: frame.id }, data: { status: FrameStatus.EM_TRANSITO } });

      return created;
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: frame.unitId,
      action: 'frametransfer.created',
      entity: 'FrameTransfer',
      entityId: transfer.id,
      metadata: { frameId: frame.id, fromUnitId: frame.unitId, toUnitId },
    });

    return reply.code(201).send({ transfer });
  });

  app.patch('/frame-transfers/:id/receive', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const transfer = await prisma.frameTransfer.findFirst({
      where: { id, tenantId: user.tenantId },
      include: { frame: true, toUnit: true },
    });
    if (!transfer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (transfer.status !== FrameTransferStatus.EM_TRANSITO) {
      return reply.code(409).send({ error: 'transferencia_finalizada' });
    }
    if (!hasPermission(user, transfer.toUnitId, 'frame.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.frame.update({
        where: { id: transfer.frameId },
        data: { unitId: transfer.toUnitId, status: FrameStatus.DISPONIVEL },
      });

      return tx.frameTransfer.update({
        where: { id },
        data: { status: FrameTransferStatus.CONCLUIDA, receivedByUserId: user.id, receivedAt: new Date() },
      });
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: transfer.toUnitId,
      action: 'frametransfer.received',
      entity: 'FrameTransfer',
      entityId: id,
      metadata: { frameId: transfer.frameId },
    });

    await createNotification({
      tenantId: user.tenantId,
      unitId: transfer.fromUnitId,
      type: 'TRANSFERENCIA_RECEBIDA',
      title: 'Transferência recebida',
      message: `${transfer.frame.brand}${transfer.frame.model ? ' ' + transfer.frame.model : ''} foi recebida por ${transfer.toUnit.name}.`,
      link: '/dashboard/transferencias',
    });

    return reply.send({ transfer: updated });
  });

  app.patch('/frame-transfers/:id/cancel', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const transfer = await prisma.frameTransfer.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!transfer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (transfer.status !== FrameTransferStatus.EM_TRANSITO) {
      return reply.code(409).send({ error: 'transferencia_finalizada' });
    }
    if (!hasPermission(user, transfer.fromUnitId, 'frame.manage') && !hasPermission(user, transfer.toUnitId, 'frame.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.frame.update({ where: { id: transfer.frameId }, data: { status: FrameStatus.DISPONIVEL } });

      return tx.frameTransfer.update({ where: { id }, data: { status: FrameTransferStatus.CANCELADA } });
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: transfer.fromUnitId,
      action: 'frametransfer.cancelled',
      entity: 'FrameTransfer',
      entityId: id,
      metadata: { frameId: transfer.frameId },
    });

    return reply.send({ transfer: updated });
  });
}
