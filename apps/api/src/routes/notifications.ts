import type { FastifyInstance } from 'fastify';
import { prisma } from '@opticore/database';
import { requireAuth } from '../lib/auth-guard';

export async function notificationRoutes(app: FastifyInstance): Promise<void> {
  app.get('/notifications', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = user.memberships.map((m) => m.unitId);

    const notifications = await prisma.notification.findMany({
      where: {
        tenantId: user.tenantId,
        OR: [{ unitId: null }, { unitId: { in: unitIds } }],
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return reply.send({
      notifications: notifications.map((n) => ({ ...n, read: n.readBy.includes(user.id) })),
    });
  });

  app.patch('/notifications/:id/read', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const notification = await prisma.notification.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!notification) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }

    if (!notification.readBy.includes(user.id)) {
      await prisma.notification.update({ where: { id }, data: { readBy: { push: user.id } } });
    }

    return reply.send({ ok: true });
  });

  app.patch('/notifications/read-all', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = user.memberships.map((m) => m.unitId);

    const unread = await prisma.notification.findMany({
      where: {
        tenantId: user.tenantId,
        OR: [{ unitId: null }, { unitId: { in: unitIds } }],
        NOT: { readBy: { has: user.id } },
      },
      select: { id: true },
    });

    await Promise.all(
      unread.map((n) => prisma.notification.update({ where: { id: n.id }, data: { readBy: { push: user.id } } })),
    );

    return reply.send({ ok: true });
  });
}
