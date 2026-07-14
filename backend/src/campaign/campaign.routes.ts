import { Router } from 'express';
import { prisma } from '../prisma';

export const campaignRouter = Router();

campaignRouter.get('/', async (_request, response, next) => {
  try {
    response.json(await prisma.campaign.findMany({ orderBy: { createdAt: 'desc' } }));
  } catch (error) { next(error); }
});

campaignRouter.post('/', async (request, response, next) => {
  try {
    const body = request.body as { name?: unknown; description?: unknown; multiplier?: unknown; affectsCommissions?: unknown; startsAt?: unknown; endsAt?: unknown; targetCategory?: unknown; targetBrand?: unknown };
    if (typeof body.name !== 'string' || body.name.trim().length === 0) { response.status(400).json({ message: 'Nome é obrigatório.' }); return; }
    const data: any = { name: body.name.trim() };
    if (typeof body.description === 'string') data.description = body.description.trim();
    if (typeof body.multiplier === 'number' && body.multiplier > 0) data.multiplier = body.multiplier;
    if (typeof body.affectsCommissions === 'boolean') data.affectsCommissions = body.affectsCommissions;
    if (typeof body.startsAt === 'string') { const d = new Date(body.startsAt); if (!Number.isNaN(d.getTime())) data.startsAt = d; }
    if (typeof body.endsAt === 'string') { const d = new Date(body.endsAt); if (!Number.isNaN(d.getTime())) data.endsAt = d; }
    if (typeof body.targetCategory === 'string') data.targetCategory = body.targetCategory.trim() || null;
    if (typeof body.targetBrand === 'string') data.targetBrand = body.targetBrand.trim() || null;
    response.status(201).json(await prisma.campaign.create({ data }));
  } catch (error) { next(error); }
});

campaignRouter.patch('/:id', async (request, response, next) => {
  try {
    const body = request.body as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    if (typeof body.name === 'string' && body.name.trim().length > 0) data.name = body.name.trim();
    if (typeof body.description === 'string') data.description = body.description.trim();
    if (body.description === null) data.description = null;
    if (typeof body.multiplier === 'number' && body.multiplier > 0) data.multiplier = body.multiplier;
    if (typeof body.affectsCommissions === 'boolean') data.affectsCommissions = body.affectsCommissions;
    if (typeof body.active === 'boolean') data.active = body.active;
    if (typeof body.startsAt === 'string') { const d = new Date(body.startsAt); if (!Number.isNaN(d.getTime())) data.startsAt = d; }
    if (body.startsAt === null) data.startsAt = null;
    if (typeof body.endsAt === 'string') { const d = new Date(body.endsAt); if (!Number.isNaN(d.getTime())) data.endsAt = d; }
    if (body.endsAt === null) data.endsAt = null;
    if (typeof body.targetCategory === 'string') data.targetCategory = body.targetCategory.trim() || null;
    if (body.targetCategory === null) data.targetCategory = null;
    if (typeof body.targetBrand === 'string') data.targetBrand = body.targetBrand.trim() || null;
    if (body.targetBrand === null) data.targetBrand = null;
    response.json(await prisma.campaign.update({ where: { id: request.params.id }, data }));
  } catch (error) { next(error); }
});

campaignRouter.delete('/:id', async (request, response, next) => {
  try {
    await prisma.campaign.delete({ where: { id: request.params.id } });
    response.status(204).end();
  } catch (error) { next(error); }
});
