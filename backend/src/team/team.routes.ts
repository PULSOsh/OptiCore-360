import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import type { Prisma } from '@prisma/client';

import { prisma } from '../prisma';

export const teamRouter = Router();

const APPLICATION_ROLE = { ADMIN: 'ADMIN', CONSULTANT: 'CONSULTANT', MARKETING: 'MARKETING' } as const;
const GOAL_SCOPE = { COMPANY: 'COMPANY', INDIVIDUAL: 'INDIVIDUAL' } as const;
const MAX_BASIS_POINTS = 10_000;
const ROLE_DISCOUNT_CEILING: Record<ApplicationRole, number> = { ADMIN: MAX_BASIS_POINTS, CONSULTANT: 1_000, MARKETING: 0 };
type ApplicationRole = (typeof APPLICATION_ROLE)[keyof typeof APPLICATION_ROLE];
type GoalScope = (typeof GOAL_SCOPE)[keyof typeof GOAL_SCOPE];

export const teamMemberSelect = {
  active: true,
  commissionRateBasisPoints: true,
  discountLimitBasisPoints: true,
  emailNormalized: true,
  id: true,
  name: true,
  profileId: true,
  role: true,
} satisfies Prisma.SystemUserSelect;

interface TeamUserInput { active?: boolean; commissionRateBasisPoints?: number; discountLimitBasisPoints?: number | null; discountLimitSource?: string | null; emailNormalized?: string; name?: string; profileId?: string | null; role?: ApplicationRole; }
interface CommercialMemberState { commissionRateBasisPoints: number; discountLimitBasisPoints: number | null; profileId: string | null; role: string; }
function isApplicationRole(value: unknown): value is ApplicationRole { return typeof value === 'string' && Object.values(APPLICATION_ROLE).includes(value as ApplicationRole); }
function isGoalScope(value: unknown): value is GoalScope { return typeof value === 'string' && Object.values(GOAL_SCOPE).includes(value as GoalScope); }
function isBasisPoints(value: unknown): value is number { return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_BASIS_POINTS; }
function teamUserInput(body: unknown): TeamUserInput {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return {};
  const candidate = body as Record<string, unknown>;
  return {
    ...(typeof candidate.email === 'string' && candidate.email.trim().length > 0 ? { emailNormalized: candidate.email.trim().toLocaleLowerCase('en-US') } : {}),
    ...(typeof candidate.name === 'string' ? { name: candidate.name.trim() } : {}),
    ...(isApplicationRole(candidate.role) ? { role: candidate.role } : {}),
    ...(typeof candidate.profileId === 'string' || candidate.profileId === null ? { profileId: candidate.profileId } : {}),
    ...(typeof candidate.active === 'boolean' ? { active: candidate.active } : {}),
    ...(isBasisPoints(candidate.commissionRateBasisPoints) ? { commissionRateBasisPoints: candidate.commissionRateBasisPoints } : {}),
    ...(isBasisPoints(candidate.discountLimitBasisPoints) || candidate.discountLimitBasisPoints === null ? { discountLimitBasisPoints: candidate.discountLimitBasisPoints as number | null } : {}),
    ...(typeof candidate.discountLimitSource === 'string' || candidate.discountLimitSource === null ? { discountLimitSource: candidate.discountLimitSource } : {}),
  };
}
function invalidBasisPoints(value: unknown): boolean { return value !== undefined && value !== null && !isBasisPoints(value); }
function hasInvalidRole(body: unknown): boolean { return typeof body === 'object' && body !== null && !Array.isArray(body) && 'role' in body && !isApplicationRole((body as Record<string, unknown>).role); }
function memberData(input: TeamUserInput): Prisma.SystemUserUncheckedUpdateInput { return { ...(input.name === undefined ? {} : { name: input.name }), ...(input.emailNormalized === undefined ? {} : { emailNormalized: input.emailNormalized }), ...(input.role === undefined ? {} : { role: input.role }), ...(input.profileId === undefined ? {} : { profileId: input.profileId }), ...(input.active === undefined ? {} : { active: input.active }), ...(input.commissionRateBasisPoints === undefined ? {} : { commissionRateBasisPoints: input.commissionRateBasisPoints }), ...(input.discountLimitBasisPoints === undefined ? {} : { discountLimitBasisPoints: input.discountLimitBasisPoints }), ...(input.discountLimitSource === undefined ? {} : { discountLimitSource: input.discountLimitSource }) }; }

async function validateCommercialLimits(input: TeamUserInput, body: unknown, current?: CommercialMemberState): Promise<string | null> {
  const candidate = body as Record<string, unknown>;
  if (hasInvalidRole(body)) return 'Papel de acesso inválido.';
  if (invalidBasisPoints(candidate.commissionRateBasisPoints) || invalidBasisPoints(candidate.discountLimitBasisPoints)) return 'Percentuais devem estar entre 0% e 100%.';
  const roleValue = input.role ?? current?.role ?? APPLICATION_ROLE.CONSULTANT;
  if (!isApplicationRole(roleValue)) return 'Papel de acesso inválido.';
  const role = roleValue;
  const commission = input.commissionRateBasisPoints ?? current?.commissionRateBasisPoints ?? 0;
  if (!isBasisPoints(commission)) return 'Comissão deve estar entre 0% e 100%.';
  const profileId = input.profileId === undefined ? current?.profileId ?? null : input.profileId;
  let profileLimit: number | null = null;
  if (profileId !== null) {
    const profile = await prisma.accessProfile.findFirst({ where: { active: true, id: profileId }, select: { discountLimitBasisPoints: true } });
    if (profile === null) return 'Perfil de acesso inválido ou inativo.';
    profileLimit = profile.discountLimitBasisPoints;
  }
  const limit = input.discountLimitBasisPoints === undefined ? current?.discountLimitBasisPoints ?? null : input.discountLimitBasisPoints;
  const ceilings = [ROLE_DISCOUNT_CEILING[role], ...(profileLimit === null ? [] : [profileLimit])];
  if (limit !== undefined && limit !== null && limit > Math.min(...ceilings)) return 'O limite individual não pode exceder o teto do papel ou perfil.';
  return null;
}

teamRouter.get('/users', async (_request, response, next) => { try { response.json(await prisma.systemUser.findMany({ orderBy: { name: 'asc' }, select: teamMemberSelect })); } catch (error) { next(error); } });
teamRouter.post('/users', async (request, response, next) => {
  try {
    const input = teamUserInput(request.body);
    if (input.name === undefined || input.name.length === 0 || input.emailNormalized === undefined) { response.status(400).json({ message: 'Nome e e-mail são obrigatórios.' }); return; }
    const commercialError = await validateCommercialLimits(input, request.body); if (commercialError !== null) { response.status(400).json({ message: commercialError }); return; }
    
    const candidate = request.body as Record<string, unknown>;
    let passwordHash: string | null = null;
    let generatedPassword: string | null = null;
    if (typeof candidate.initialPassword === 'string' && candidate.initialPassword.length > 0) {
      passwordHash = await argon2.hash(candidate.initialPassword, { type: argon2.argon2id });
    } else {
      generatedPassword = randomBytes(8).toString('hex');
      passwordHash = await argon2.hash(generatedPassword, { type: argon2.argon2id });
    }

    const user = await prisma.systemUser.create({ data: { active: true, commissionRateBasisPoints: input.commissionRateBasisPoints ?? 0, discountLimitBasisPoints: input.discountLimitBasisPoints ?? null, discountLimitSource: input.discountLimitSource ?? null, emailNormalized: input.emailNormalized, isSystemAdmin: false, name: input.name, profileId: input.profileId ?? null, role: input.role ?? APPLICATION_ROLE.CONSULTANT, passwordHash, mustChangePassword: true }, select: teamMemberSelect });
    
    // Auto-link to the current admin's store, or the first available store if not found
    const targetStoreId = request.auth?.storeId ?? (await prisma.store.findFirst())?.id;
    if (targetStoreId) {
      await prisma.storeMember.create({ data: { storeId: targetStoreId, userId: user.id, role: 'MEMBER' } });
    }

    await prisma.auditLog.create({ data: { action: 'TEAM_MEMBER_CREATED', entityType: 'SystemUser', entityId: user.id, userId: request.auth?.id ?? null } }); 
    
    if (generatedPassword !== null) {
      response.status(201).json({ ...user, generatedPassword });
    } else {
      response.status(201).json(user);
    }
  } catch (error) { next(error); }
});
teamRouter.get('/users/:id', async (request, response, next) => {
  try {
    const user = await prisma.systemUser.findUnique({ where: { id: request.params.id }, select: teamMemberSelect });
    if (user === null) { response.status(404).json({ message: 'Membro não encontrado.' }); return; }
    response.json(user);
  } catch (error) { next(error); }
});
teamRouter.patch('/users/:id', async (request, response, next) => {
  try {
    const input = teamUserInput(request.body); const current = await prisma.systemUser.findUnique({ where: { id: request.params.id }, select: { commissionRateBasisPoints: true, discountLimitBasisPoints: true, profileId: true, role: true } });
    if (current === null) { response.status(404).json({ message: 'Membro não encontrado.' }); return; }
    if (request.auth?.id === request.params.id && (input.active === false || input.role !== undefined && input.role !== APPLICATION_ROLE.ADMIN)) { response.status(400).json({ message: 'Use outro administrador para alterar seu próprio acesso.' }); return; }
    const commercialError = await validateCommercialLimits(input, request.body, current); if (commercialError !== null) { response.status(400).json({ message: commercialError }); return; }
    const user = await prisma.$transaction(async (transaction) => { const updated = await transaction.systemUser.update({ where: { id: request.params.id }, data: memberData(input), select: teamMemberSelect }); if (input.active === false) await transaction.authSession.updateMany({ where: { userId: updated.id, revokedAt: null }, data: { revokedAt: new Date() } }); return updated; });
    await prisma.auditLog.create({ data: { action: input.active === false ? 'TEAM_MEMBER_DEACTIVATED' : 'TEAM_MEMBER_UPDATED', entityType: 'SystemUser', entityId: user.id, userId: request.auth?.id ?? null } }); response.json(user);
  } catch (error) { next(error); }
});

teamRouter.delete('/users/:id', async (request, response, next) => {
  try {
    if (request.auth?.id === request.params.id) { response.status(400).json({ message: 'Não é possível excluir seu próprio usuário.' }); return; }
    const user = await prisma.systemUser.findUnique({ where: { id: request.params.id }, select: { id: true, name: true } });
    if (user === null) { response.status(404).json({ message: 'Membro não encontrado.' }); return; }
    await prisma.$transaction(async (tx) => {
      await tx.authSession.deleteMany({ where: { userId: user.id } });
      await tx.passwordResetToken.deleteMany({ where: { userId: user.id } });
      await tx.storeMember.deleteMany({ where: { userId: user.id } });
      await tx.systemUser.delete({ where: { id: user.id } });
    });
    await prisma.auditLog.create({ data: { action: 'TEAM_MEMBER_DELETED', entityType: 'SystemUser', entityId: user.id, userId: request.auth?.id ?? null, metadata: JSON.stringify({ deletedUserName: user.name }) } });
    response.status(204).end();
  } catch (error) { next(error); }
});
teamRouter.get('/profiles', async (_request, response, next) => { try { response.json(await prisma.accessProfile.findMany({ orderBy: { name: 'asc' }, select: { active: true, discountLimitBasisPoints: true, id: true, name: true } })); } catch (error) { next(error); } });
teamRouter.post('/profiles', async (request, response, next) => { try { const body = request.body as { discountLimitBasisPoints?: unknown; name?: unknown }; if (typeof body.name !== 'string' || body.name.trim().length === 0) { response.status(400).json({ message: 'Nome é obrigatório.' }); return; } if (body.discountLimitBasisPoints !== undefined && body.discountLimitBasisPoints !== null && !isBasisPoints(body.discountLimitBasisPoints)) { response.status(400).json({ message: 'Limite de desconto deve estar entre 0% e 100%.' }); return; } const data = body.discountLimitBasisPoints === undefined ? { name: body.name.trim() } : { discountLimitBasisPoints: body.discountLimitBasisPoints as number | null, name: body.name.trim() }; response.status(201).json(await prisma.accessProfile.create({ data, select: { active: true, discountLimitBasisPoints: true, id: true, name: true } })); } catch (error) { next(error); } });
teamRouter.get('/goals', async (request, response, next) => { try { const month = typeof request.query.month === 'string' ? new Date(request.query.month) : undefined; response.json(await prisma.salesGoal.findMany({ ...(month !== undefined && !Number.isNaN(month.getTime()) ? { where: { referenceMonth: month } } : {}), orderBy: { referenceMonth: 'desc' } })); } catch (error) { next(error); } });
teamRouter.post('/goals', async (request, response, next) => { try { const body = request.body as { referenceMonth?: unknown; scope?: unknown; sellerId?: unknown; targetCents?: unknown }; const referenceMonth = new Date(typeof body.referenceMonth === 'string' ? body.referenceMonth : ''); if (Number.isNaN(referenceMonth.getTime()) || !isGoalScope(body.scope) || typeof body.targetCents !== 'number' || !Number.isInteger(body.targetCents) || body.targetCents < 0) { response.status(400).json({ message: 'Meta inválida.' }); return; } if (body.scope === GOAL_SCOPE.COMPANY && body.sellerId !== undefined && body.sellerId !== null) { response.status(400).json({ message: 'Meta geral não pode ter vendedor.' }); return; } if (body.scope === GOAL_SCOPE.INDIVIDUAL) { if (typeof body.sellerId !== 'string') { response.status(400).json({ message: 'Meta individual exige vendedor ativo.' }); return; } const seller = await prisma.systemUser.findFirst({ where: { active: true, id: body.sellerId, role: APPLICATION_ROLE.CONSULTANT }, select: { id: true } }); if (seller === null) { response.status(400).json({ message: 'Vendedor ativo não encontrado.' }); return; } } response.status(201).json(await prisma.salesGoal.create({ data: { referenceMonth, scope: body.scope, sellerId: body.scope === GOAL_SCOPE.INDIVIDUAL ? body.sellerId as string : null, targetCents: body.targetCents } })); } catch (error) { next(error); } });
teamRouter.get('/performance/:userId', async (request, response, next) => { try { const user = await prisma.systemUser.findUnique({ where: { id: request.params.userId }, select: { commissionRateBasisPoints: true, id: true, name: true } }); if (user === null) { response.status(404).json({ message: 'Usuário não encontrado.' }); return; } const orders = await prisma.order.findMany({ where: { sellerName: user.name, status: { in: ['CONFIRMED', 'IN_PRODUCTION', 'READY', 'DELIVERED'] } } }); const salesCents = orders.reduce((sum, order) => sum + (order.totalCents || Math.round(order.value * 100)), 0); const goal = await prisma.salesGoal.findFirst({ where: { sellerId: user.id }, orderBy: { referenceMonth: 'desc' } }); response.json({ user, goalCents: goal?.targetCents ?? 0, salesCents, commissionCents: Math.round(salesCents * user.commissionRateBasisPoints / 10_000) }); } catch (error) { next(error); } });
