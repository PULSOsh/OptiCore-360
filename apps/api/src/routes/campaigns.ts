import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, CampaignChannel, CampaignStatus, LeadStage } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';

const createCampaignSchema = z.object({
  unitId: z.string().uuid(),
  name: z.string().min(1),
  channel: z.nativeEnum(CampaignChannel).default(CampaignChannel.OUTRO),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  budget: z.number().min(0).optional(),
  notes: z.string().optional(),
});

const updateCampaignStatusSchema = z.object({
  status: z.nativeEnum(CampaignStatus),
});

export async function campaignRoutes(app: FastifyInstance): Promise<void> {
  app.get('/campaigns', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = user.memberships.filter((m) => hasPermission(user, m.unitId, 'marketing.view')).map((m) => m.unitId);
    if (unitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const campaigns = await prisma.campaign.findMany({
      where: { tenantId: user.tenantId, unitId: { in: unitIds } },
      orderBy: { createdAt: 'desc' },
    });

    const leadStats = await prisma.lead.groupBy({
      by: ['campaignId', 'stage'],
      where: { tenantId: user.tenantId, campaignId: { in: campaigns.map((c) => c.id) } },
      _count: { _all: true },
      _sum: { estimatedValue: true },
    });

    const results = campaigns.map((campaign) => {
      const rows = leadStats.filter((s) => s.campaignId === campaign.id);
      const totalLeads = rows.reduce((sum, r) => sum + r._count._all, 0);
      const wonRows = rows.filter((r) => r.stage === LeadStage.GANHO);
      const wonLeads = wonRows.reduce((sum, r) => sum + r._count._all, 0);
      const wonValue = wonRows.reduce((sum, r) => sum + Number(r._sum.estimatedValue ?? 0), 0);
      return { ...campaign, totalLeads, wonLeads, wonValue };
    });

    return reply.send({ campaigns: results });
  });

  app.post('/campaigns', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = createCampaignSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const { unitId } = parsed.data;
    if (!hasPermission(user, unitId, 'marketing.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { name, channel, startDate, endDate, budget, notes } = parsed.data;
    const campaign = await prisma.campaign.create({
      data: {
        tenantId: user.tenantId,
        unitId,
        name,
        channel,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
        budget,
        notes,
      },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId,
      action: 'campaign.created',
      entity: 'Campaign',
      entityId: campaign.id,
    });

    return reply.code(201).send({ campaign });
  });

  app.patch('/campaigns/:id/status', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateCampaignStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }

    const campaign = await prisma.campaign.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!campaign) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, campaign.unitId, 'marketing.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { status } = parsed.data;
    const updated = await prisma.campaign.update({ where: { id }, data: { status } });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: campaign.unitId,
      action: 'campaign.status_changed',
      entity: 'Campaign',
      entityId: id,
      metadata: { from: campaign.status, to: status },
    });

    return reply.send({ campaign: updated });
  });
}
