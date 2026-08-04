import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, DevicePurpose } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { generateDeviceKey, hashDeviceKey } from '../lib/device-auth';

const createDeviceSchema = z.object({
  unitId: z.string().uuid(),
  name: z.string().min(1),
  purpose: z.nativeEnum(DevicePurpose).default(DevicePurpose.PDV_CONSERTO),
});

export async function deviceRoutes(app: FastifyInstance): Promise<void> {
  app.get('/devices', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = user.memberships
      .filter((m) => hasPermission(user, m.unitId, 'device.manage'))
      .map((m) => m.unitId);
    if (unitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const devices = await prisma.device.findMany({
      where: { tenantId: user.tenantId, unitId: { in: unitIds } },
      select: {
        id: true,
        unitId: true,
        name: true,
        purpose: true,
        isActive: true,
        lastUsedAt: true,
        createdAt: true,
        revokedAt: true,
        createdBy: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({ devices });
  });

  app.post('/devices', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = createDeviceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }
    const { unitId, name, purpose } = parsed.data;

    if (!hasPermission(user, unitId, 'device.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const apiKey = generateDeviceKey();
    const device = await prisma.device.create({
      data: {
        tenantId: user.tenantId,
        unitId,
        name,
        purpose,
        apiKeyHash: hashDeviceKey(apiKey),
        createdByUserId: user.id,
      },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId,
      action: 'device.created',
      entity: 'Device',
      entityId: device.id,
      metadata: { name, purpose },
    });

    return reply.code(201).send({
      device: { id: device.id, name: device.name, unitId: device.unitId, purpose: device.purpose },
      apiKey,
    });
  });

  app.post('/devices/:id/revoke', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const device = await prisma.device.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!device) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, device.unitId, 'device.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const updated = await prisma.device.update({
      where: { id },
      data: { isActive: false, revokedAt: new Date() },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: device.unitId,
      action: 'device.revoked',
      entity: 'Device',
      entityId: id,
    });

    return reply.send({ device: { id: updated.id, isActive: updated.isActive } });
  });
}
