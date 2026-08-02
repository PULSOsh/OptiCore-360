import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, TenantPlan } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { sendEmail, planChangedEmailTemplate } from '../lib/email';

const updatePlanSchema = z.object({
  plan: z.nativeEnum(TenantPlan),
});

export async function tenantRoutes(app: FastifyInstance): Promise<void> {
  app.patch('/tenant/plan', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const canManage = user.memberships.some((m) => hasPermission(user, m.unitId, 'tenant.manage'));
    if (!canManage) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const parsed = updatePlanSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }

    const { plan } = parsed.data;
    const tenant = await prisma.tenant.findUnique({ where: { id: user.tenantId } });
    if (!tenant) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }

    const updated = await prisma.tenant.update({ where: { id: user.tenantId }, data: { plan } });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      action: 'tenant.plan_changed',
      entity: 'Tenant',
      entityId: user.tenantId,
      metadata: { from: tenant.plan, to: plan },
    });

    await sendEmail({
      to: user.email,
      subject: 'Plano atualizado',
      html: planChangedEmailTemplate(user.name, updated.name, plan),
    });

    return reply.send({ tenant: updated });
  });
}
