import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, CashSessionStatus, CashMovementType, PaymentMethod, SaleType } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';

const openSessionSchema = z.object({
  unitId: z.string().uuid(),
  openingAmount: z.number().min(0),
});

const createMovementSchema = z.object({
  type: z.nativeEnum(CashMovementType),
  amount: z.number().min(0.01),
  reason: z.string().optional(),
});

const closeSessionSchema = z.object({
  counted: z.array(z.object({ method: z.nativeEnum(PaymentMethod), amount: z.number().min(0) })),
  notes: z.string().optional(),
});

function toNumber(value: unknown): number {
  return Number(value as number | string);
}

async function computeExpectedByMethod(
  tenantId: string,
  unitId: string,
  session: { id: string; openingAmount: unknown; openedAt: Date },
): Promise<Record<string, number>> {
  const payments = await prisma.salePayment.findMany({
    where: {
      createdAt: { gte: session.openedAt },
      sale: { tenantId, unitId },
    },
    select: { method: true, amount: true },
  });

  const movements = await prisma.cashMovement.findMany({
    where: { tenantId, sessionId: session.id },
    select: { type: true, amount: true },
  });

  const expected: Record<string, number> = {};
  for (const method of Object.values(PaymentMethod)) {
    expected[method] = 0;
  }
  for (const p of payments) {
    expected[p.method] = (expected[p.method] ?? 0) + toNumber(p.amount);
  }

  let cashAdjustment = toNumber(session.openingAmount);
  for (const m of movements) {
    cashAdjustment += m.type === CashMovementType.SUPRIMENTO ? toNumber(m.amount) : -toNumber(m.amount);
  }
  expected[PaymentMethod.DINHEIRO] = (expected[PaymentMethod.DINHEIRO] ?? 0) + cashAdjustment;

  return expected;
}

async function computeResumoPorTipo(
  tenantId: string,
  unitId: string,
  session: { openedAt: Date },
): Promise<Record<string, { total: number; porMetodo: Record<string, number> }>> {
  const payments = await prisma.salePayment.findMany({
    where: {
      createdAt: { gte: session.openedAt },
      sale: { tenantId, unitId },
    },
    select: { method: true, amount: true, sale: { select: { type: true } } },
  });

  const resumo: Record<string, { total: number; porMetodo: Record<string, number> }> = {
    [SaleType.VENDA]: { total: 0, porMetodo: {} },
    [SaleType.CONSERTO]: { total: 0, porMetodo: {} },
  };

  for (const p of payments) {
    const bucket = resumo[p.sale.type];
    const amount = toNumber(p.amount);
    bucket.total += amount;
    bucket.porMetodo[p.method] = (bucket.porMetodo[p.method] ?? 0) + amount;
  }

  return resumo;
}

export async function cashRoutes(app: FastifyInstance): Promise<void> {
  app.get('/cash-sessions', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = user.memberships.filter((m) => hasPermission(user, m.unitId, 'cash.view')).map((m) => m.unitId);
    if (unitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const sessions = await prisma.cashSession.findMany({
      where: { tenantId: user.tenantId, unitId: { in: unitIds } },
      orderBy: { openedAt: 'desc' },
      take: 30,
      include: { openedBy: { select: { name: true } }, closedBy: { select: { name: true } } },
    });

    return reply.send({ sessions });
  });

  app.get('/cash-sessions/current', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { unitId } = request.query as { unitId?: string };
    if (!unitId || !hasPermission(user, unitId, 'cash.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const session = await prisma.cashSession.findFirst({
      where: { tenantId: user.tenantId, unitId, status: CashSessionStatus.ABERTO },
      include: { movements: true, openedBy: { select: { name: true } } },
    });

    if (!session) {
      return reply.send({ session: null });
    }

    const expectedByMethod = await computeExpectedByMethod(user.tenantId, unitId, session);
    const resumoPorTipo = await computeResumoPorTipo(user.tenantId, unitId, session);
    return reply.send({ session, expectedByMethod, resumoPorTipo });
  });

  app.post('/cash-sessions/open', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = openSessionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const { unitId, openingAmount } = parsed.data;
    if (!hasPermission(user, unitId, 'cash.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const existing = await prisma.cashSession.findFirst({
      where: { tenantId: user.tenantId, unitId, status: CashSessionStatus.ABERTO },
    });
    if (existing) {
      return reply.code(409).send({ error: 'caixa_ja_aberto' });
    }

    const session = await prisma.cashSession.create({
      data: { tenantId: user.tenantId, unitId, openingAmount, openedByUserId: user.id },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId,
      action: 'cash.opened',
      entity: 'CashSession',
      entityId: session.id,
      metadata: { openingAmount },
    });

    return reply.code(201).send({ session });
  });

  app.post('/cash-sessions/:id/movements', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = createMovementSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const session = await prisma.cashSession.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!session) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (session.status !== CashSessionStatus.ABERTO) {
      return reply.code(409).send({ error: 'caixa_fechado' });
    }
    if (!hasPermission(user, session.unitId, 'cash.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { type, amount, reason } = parsed.data;
    const movement = await prisma.cashMovement.create({
      data: { tenantId: user.tenantId, sessionId: session.id, type, amount, reason, userId: user.id },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: session.unitId,
      action: 'cash.movement_registered',
      entity: 'CashSession',
      entityId: session.id,
      metadata: { type, amount, reason },
    });

    return reply.code(201).send({ movement });
  });

  app.patch('/cash-sessions/:id/close', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = closeSessionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const session = await prisma.cashSession.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!session) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (session.status !== CashSessionStatus.ABERTO) {
      return reply.code(409).send({ error: 'caixa_ja_fechado' });
    }
    if (!hasPermission(user, session.unitId, 'cash.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { counted, notes } = parsed.data;
    const expectedByMethod = await computeExpectedByMethod(user.tenantId, session.unitId, session);

    const countedByMethod: Record<string, number> = {};
    for (const c of counted) {
      countedByMethod[c.method] = c.amount;
    }

    let divergenceTotal = 0;
    for (const method of Object.values(PaymentMethod)) {
      divergenceTotal += (countedByMethod[method] ?? 0) - (expectedByMethod[method] ?? 0);
    }

    if (Math.abs(divergenceTotal) > 0.01 && !notes) {
      const resumoPorTipo = await computeResumoPorTipo(user.tenantId, session.unitId, session);
      return reply.code(400).send({ error: 'justificativa_obrigatoria', divergenceTotal, expectedByMethod, resumoPorTipo });
    }

    const updated = await prisma.cashSession.update({
      where: { id },
      data: {
        status: CashSessionStatus.FECHADO,
        closedByUserId: user.id,
        closedAt: new Date(),
        expectedByMethod,
        countedByMethod,
        divergenceTotal,
        divergenceNotes: notes,
      },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: session.unitId,
      action: 'cash.closed',
      entity: 'CashSession',
      entityId: session.id,
      metadata: { divergenceTotal },
    });

    const resumoPorTipo = await computeResumoPorTipo(user.tenantId, session.unitId, session);
    return reply.send({ session: updated, resumoPorTipo });
  });
}
