import { Router } from 'express';

import { prisma } from '../prisma';

export const teamRouter = Router();

const APPLICATION_ROLE = { ADMIN: 'ADMIN', CONSULTANT: 'CONSULTANT', MARKETING: 'MARKETING' } as const;
type ApplicationRole = (typeof APPLICATION_ROLE)[keyof typeof APPLICATION_ROLE];

interface TeamUserInput { active?: boolean; commissionRateBasisPoints?: number; discountLimitBasisPoints?: number | null; discountLimitSource?: string | null; emailNormalized?: string; name?: string; profileId?: string | null; role?: ApplicationRole; }

function isApplicationRole(value: unknown): value is ApplicationRole { return typeof value === 'string' && Object.values(APPLICATION_ROLE).includes(value as ApplicationRole); }
function teamUserInput(body: unknown): TeamUserInput {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return {};
  const candidate = body as Record<string, unknown>;
  return {
    ...(typeof candidate.email === 'string' && candidate.email.trim().length > 0 ? { emailNormalized: candidate.email.trim().toLocaleLowerCase('en-US') } : {}),
    ...(typeof candidate.name === 'string' ? { name: candidate.name.trim() } : {}),
    ...(isApplicationRole(candidate.role) ? { role: candidate.role } : {}),
    ...(typeof candidate.profileId === 'string' || candidate.profileId === null ? { profileId: candidate.profileId } : {}),
    ...(typeof candidate.active === 'boolean' ? { active: candidate.active } : {}),
    ...(typeof candidate.commissionRateBasisPoints === 'number' && Number.isInteger(candidate.commissionRateBasisPoints) && candidate.commissionRateBasisPoints >= 0 ? { commissionRateBasisPoints: candidate.commissionRateBasisPoints } : {}),
    ...((typeof candidate.discountLimitBasisPoints === 'number' && Number.isInteger(candidate.discountLimitBasisPoints)) || candidate.discountLimitBasisPoints === null ? { discountLimitBasisPoints: candidate.discountLimitBasisPoints as number | null } : {}),
    ...(typeof candidate.discountLimitSource === 'string' || candidate.discountLimitSource === null ? { discountLimitSource: candidate.discountLimitSource } : {}),
  };
}

teamRouter.get('/users', async (_request, response, next) => { try { response.json(await prisma.systemUser.findMany({ orderBy: { name: 'asc' }, include: { profile: true } })); } catch (error) { next(error); } });
teamRouter.post('/users', async (request, response, next) => {
  try {
    const input = teamUserInput(request.body);
    if (input.name === undefined || input.name.length === 0 || input.emailNormalized === undefined) { response.status(400).json({ message: 'Nome e e-mail são obrigatórios.' }); return; }
    const user = await prisma.systemUser.create({ data: { name: input.name, emailNormalized: input.emailNormalized, role: input.role ?? APPLICATION_ROLE.CONSULTANT, profileId: input.profileId ?? null, active: true, commissionRateBasisPoints: input.commissionRateBasisPoints ?? 0, discountLimitBasisPoints: input.discountLimitBasisPoints ?? null, discountLimitSource: input.discountLimitSource ?? null, isSystemAdmin: false } });
    await prisma.auditLog.create({ data: { action: 'TEAM_MEMBER_CREATED', entityType: 'SystemUser', entityId: user.id, userId: request.auth?.id ?? null } });
    response.status(201).json(user);
  } catch (error) { next(error); }
});
teamRouter.patch('/users/:id', async (request, response, next) => {
  try {
    const input = teamUserInput(request.body);
    if (request.auth?.id === request.params.id && (input.active === false || input.role !== undefined && input.role !== APPLICATION_ROLE.ADMIN)) { response.status(400).json({ message: 'Use outro administrador para alterar seu próprio acesso.' }); return; }
    const user = await prisma.$transaction(async (transaction) => {
      const updated = await transaction.systemUser.update({ where: { id: request.params.id }, data: input });
      if (input.active === false) await transaction.authSession.updateMany({ where: { userId: updated.id, revokedAt: null }, data: { revokedAt: new Date() } });
      return updated;
    });
    await prisma.auditLog.create({ data: { action: input.active === false ? 'TEAM_MEMBER_DEACTIVATED' : 'TEAM_MEMBER_UPDATED', entityType: 'SystemUser', entityId: user.id, userId: request.auth?.id ?? null } });
    response.json(user);
  } catch (error) { next(error); }
});
teamRouter.get('/profiles', async (_request, response, next) => { try { response.json(await prisma.accessProfile.findMany({ orderBy: { name: 'asc' } })); } catch (error) { next(error); } });
teamRouter.post('/profiles', async (request, response, next) => { try { const body = request.body as { discountLimitBasisPoints?: unknown; name?: unknown }; if (typeof body.name !== 'string' || body.name.trim().length === 0) { response.status(400).json({ message: 'Nome é obrigatório.' }); return; } response.status(201).json(await prisma.accessProfile.create({ data: { name: body.name.trim(), discountLimitBasisPoints: typeof body.discountLimitBasisPoints === 'number' && Number.isInteger(body.discountLimitBasisPoints) ? body.discountLimitBasisPoints : null } })); } catch (error) { next(error); } });
teamRouter.get('/goals', async (request, response, next) => { try { const month = typeof request.query.month === 'string' ? new Date(request.query.month) : undefined; response.json(await prisma.salesGoal.findMany({ ...(month !== undefined && !Number.isNaN(month.getTime()) ? { where: { referenceMonth: month } } : {}), orderBy: { referenceMonth: 'desc' } })); } catch (error) { next(error); } });
teamRouter.post('/goals', async (request, response, next) => { try { const body = request.body as { referenceMonth?: unknown; scope?: unknown; sellerId?: unknown; targetCents?: unknown }; const referenceMonth = new Date(typeof body.referenceMonth === 'string' ? body.referenceMonth : ''); if (Number.isNaN(referenceMonth.getTime()) || typeof body.scope !== 'string' || typeof body.targetCents !== 'number' || !Number.isInteger(body.targetCents)) { response.status(400).json({ message: 'Meta inválida.' }); return; } response.status(201).json(await prisma.salesGoal.create({ data: { referenceMonth, scope: body.scope, sellerId: typeof body.sellerId === 'string' ? body.sellerId : null, targetCents: body.targetCents } })); } catch (error) { next(error); } });
teamRouter.get('/performance/:userId', async (request, response, next) => { try { const user = await prisma.systemUser.findUnique({ where: { id: request.params.userId } }); if (user === null) { response.status(404).json({ message: 'Usuário não encontrado.' }); return; } const orders = await prisma.order.findMany({ where: { sellerName: user.name, status: { in: ['CONFIRMED', 'IN_PRODUCTION', 'READY', 'DELIVERED'] } } }); const salesCents = orders.reduce((sum, order) => sum + (order.totalCents || Math.round(order.value * 100)), 0); const goal = await prisma.salesGoal.findFirst({ where: { sellerId: user.id }, orderBy: { referenceMonth: 'desc' } }); response.json({ user, goalCents: goal?.targetCents ?? 0, salesCents, commissionCents: Math.round(salesCents * user.commissionRateBasisPoints / 10_000) }); } catch (error) { next(error); } });
