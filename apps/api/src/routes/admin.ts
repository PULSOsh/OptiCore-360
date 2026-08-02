import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, TenantStatus } from '@opticore/database';
import { requireSuperAdmin } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';

const updateStatusSchema = z.object({
  status: z.nativeEnum(TenantStatus),
});

export async function adminRoutes(app: FastifyInstance): Promise<void> {
  app.get('/admin/tenants', { preHandler: requireSuperAdmin }, async (request, reply) => {
    const tenants = await prisma.tenant.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { users: true, units: true, customers: true } },
      },
    });

    return reply.send({
      tenants: tenants.map((t) => ({
        id: t.id,
        name: t.name,
        plan: t.plan,
        status: t.status,
        trialEndsAt: t.trialEndsAt,
        createdAt: t.createdAt,
        userCount: t._count.users,
        unitCount: t._count.units,
        customerCount: t._count.customers,
      })),
    });
  });

  app.patch('/admin/tenants/:id/status', { preHandler: requireSuperAdmin }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }

    const tenant = await prisma.tenant.findUnique({ where: { id } });
    if (!tenant) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }

    const { status } = parsed.data;
    const updated = await prisma.tenant.update({ where: { id }, data: { status } });

    await writeAudit({
      tenantId: id,
      userId: user.id,
      action: 'admin.tenant_status_changed',
      entity: 'Tenant',
      entityId: id,
      metadata: { from: tenant.status, to: status, changedBySuperAdmin: true },
    });

    return reply.send({ tenant: updated });
  });
}
