import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, Prisma, CashSessionStatus, CashMovementType, PaymentMethod, SaleStatus, SaleType } from '@opticore/database';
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

const assistedCloseSessionSchema = z.object({
  confirmation: z.literal(true),
});

const ASSISTED_CLOSE_AFTER_MS = 24 * 60 * 60 * 1000;

type CashDbClient = Prisma.TransactionClient | typeof prisma;

class CashResponseError extends Error {
  constructor(
    public readonly code: string,
    public readonly statusCode: number,
    public readonly payload?: Record<string, unknown>,
  ) {
    super(code);
  }
}

function isSerializationConflict(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034';
}

async function runSerializable<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await prisma.$transaction(work, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (!isSerializationConflict(error) || attempt === 2) throw error;
    }
  }

  throw new Error('transacao_nao_concluida');
}

async function lockUnit(tx: Prisma.TransactionClient, tenantId: string, unitId: string): Promise<boolean> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>(
    Prisma.sql`SELECT "id" FROM "units" WHERE "id" = ${unitId} AND "tenantId" = ${tenantId} FOR UPDATE`,
  );
  return rows.length > 0;
}

async function lockCashSession(tx: Prisma.TransactionClient, tenantId: string, id: string) {
  const rows = await tx.$queryRaw<Array<{ id: string }>>(
    Prisma.sql`SELECT "id" FROM "cash_sessions" WHERE "id" = ${id} AND "tenantId" = ${tenantId} FOR UPDATE`,
  );
  if (rows.length === 0) return null;
  return tx.cashSession.findUnique({ where: { id } });
}

function isAssistedCloseRequired(openedAt: Date, now = Date.now()): boolean {
  return now - openedAt.getTime() > ASSISTED_CLOSE_AFTER_MS;
}

function toNumber(value: unknown): number {
  return Number(value as number | string);
}

async function computeExpectedByMethod(
  client: CashDbClient,
  tenantId: string,
  unitId: string,
  session: { id: string; openingAmount: unknown; openedAt: Date },
): Promise<Record<string, number>> {
  const payments = await client.salePayment.findMany({
    where: {
      createdAt: { gte: session.openedAt },
      method: { not: PaymentMethod.CREDIARIO },
      sale: { tenantId, unitId },
    },
    select: { method: true, amount: true },
  });
  const refunds = await client.paymentRefund.findMany({
    where: { tenantId, unitId, voidedAt: null, createdAt: { gte: session.openedAt } },
    select: { method: true, amount: true },
  });

  const movements = await client.cashMovement.findMany({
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
  for (const refund of refunds) {
    expected[refund.method] = (expected[refund.method] ?? 0) - toNumber(refund.amount);
  }

  let cashAdjustment = toNumber(session.openingAmount);
  for (const m of movements) {
    cashAdjustment += m.type === CashMovementType.SUPRIMENTO ? toNumber(m.amount) : -toNumber(m.amount);
  }
  expected[PaymentMethod.DINHEIRO] = (expected[PaymentMethod.DINHEIRO] ?? 0) + cashAdjustment;

  return expected;
}

async function computeResumoPorTipo(
  client: CashDbClient,
  tenantId: string,
  unitId: string,
  session: { openedAt: Date },
): Promise<Record<string, { total: number; porMetodo: Record<string, number>; refunded: number; refundsPorMetodo: Record<string, number>; netTotal: number; cancelledCount: number; cancelledAmount: number }>> {
  const payments = await client.salePayment.findMany({
    where: {
      createdAt: { gte: session.openedAt },
      method: { not: PaymentMethod.CREDIARIO },
      sale: { tenantId, unitId },
    },
    select: { method: true, amount: true, sale: { select: { type: true, status: true } } },
  });
  const refunds = await client.paymentRefund.findMany({
    where: { tenantId, unitId, voidedAt: null, createdAt: { gte: session.openedAt } },
    select: { method: true, amount: true, payment: { select: { sale: { select: { type: true } } } } },
  });

  const resumo: Record<string, { total: number; porMetodo: Record<string, number>; refunded: number; refundsPorMetodo: Record<string, number>; netTotal: number; cancelledCount: number; cancelledAmount: number }> = {
    [SaleType.VENDA]: { total: 0, porMetodo: {}, refunded: 0, refundsPorMetodo: {}, netTotal: 0, cancelledCount: 0, cancelledAmount: 0 },
    [SaleType.CONSERTO]: { total: 0, porMetodo: {}, refunded: 0, refundsPorMetodo: {}, netTotal: 0, cancelledCount: 0, cancelledAmount: 0 },
  };

  for (const p of payments) {
    const bucket = resumo[p.sale.type];
    const amount = toNumber(p.amount);
    bucket.total += amount;
    bucket.netTotal += amount;
    bucket.porMetodo[p.method] = (bucket.porMetodo[p.method] ?? 0) + amount;
    if (p.sale.status === SaleStatus.CANCELADA) {
      bucket.cancelledCount += 1;
      bucket.cancelledAmount += amount;
    }
  }
  for (const refund of refunds) {
    const bucket = resumo[refund.payment.sale.type];
    const amount = toNumber(refund.amount);
    bucket.refunded += amount;
    bucket.netTotal -= amount;
    bucket.refundsPorMetodo[refund.method] = (bucket.refundsPorMetodo[refund.method] ?? 0) + amount;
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
      include: {
        unit: { select: { name: true } },
        openedBy: { select: { name: true } },
        closedBy: { select: { name: true } },
      },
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

    const expectedByMethod = await computeExpectedByMethod(prisma, user.tenantId, unitId, session);
    const resumoPorTipo = await computeResumoPorTipo(prisma, user.tenantId, unitId, session);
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

    try {
      const session = await runSerializable(async (tx) => {
        const unitExists = await lockUnit(tx, user.tenantId, unitId);
        if (!unitExists) throw new CashResponseError('nao_encontrado', 404);

        const existing = await tx.cashSession.findFirst({
          where: { tenantId: user.tenantId, unitId, status: CashSessionStatus.ABERTO },
        });
        if (existing) throw new CashResponseError('caixa_ja_aberto', 409);

        const created = await tx.cashSession.create({
          data: { tenantId: user.tenantId, unitId, openingAmount, openedByUserId: user.id },
        });

        await writeAudit({
          tenantId: user.tenantId,
          userId: user.id,
          unitId,
          action: 'cash.opened',
          entity: 'CashSession',
          entityId: created.id,
          metadata: { openingAmount },
        }, tx);

        return created;
      });

      return reply.code(201).send({ session });
    } catch (error) {
      if (error instanceof CashResponseError) return reply.code(error.statusCode).send({ error: error.code, ...error.payload });
      if (isSerializationConflict(error)) return reply.code(409).send({ error: 'caixa_ja_aberto' });
      throw error;
    }
  });

  app.post('/cash-sessions/:id/movements', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = createMovementSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const { type, amount, reason } = parsed.data;
    try {
      const movement = await runSerializable(async (tx) => {
        const session = await lockCashSession(tx, user.tenantId, id);
        if (!session) throw new CashResponseError('nao_encontrado', 404);
        if (!hasPermission(user, session.unitId, 'cash.manage')) throw new CashResponseError('sem_permissao', 403);
        if (session.status !== CashSessionStatus.ABERTO) throw new CashResponseError('caixa_fechado', 409);

        const created = await tx.cashMovement.create({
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
        }, tx);

        return created;
      });

      return reply.code(201).send({ movement });
    } catch (error) {
      if (error instanceof CashResponseError) {
        if (error.code === 'nao_encontrado') return reply.code(error.statusCode).send({ error: error.code });
        return reply.code(error.statusCode).send({ error: error.code });
      }
      if (isSerializationConflict(error)) return reply.code(409).send({ error: 'caixa_fechado' });
      throw error;
    }
  });

  app.patch('/cash-sessions/:id/close', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = closeSessionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const { counted, notes } = parsed.data;
    if (new Set(counted.map((item) => item.method)).size !== counted.length) {
      return reply.code(400).send({ error: 'metodos_duplicados' });
    }

    try {
      const result = await runSerializable(async (tx) => {
        const session = await lockCashSession(tx, user.tenantId, id);
        if (!session) throw new CashResponseError('nao_encontrado', 404);
        if (!hasPermission(user, session.unitId, 'cash.manage')) throw new CashResponseError('sem_permissao', 403);
        if (session.status !== CashSessionStatus.ABERTO) throw new CashResponseError('caixa_ja_fechado', 409);
        if (isAssistedCloseRequired(session.openedAt)) throw new CashResponseError('fechamento_assistido_obrigatorio', 409);

        const expectedByMethod = await computeExpectedByMethod(tx, user.tenantId, session.unitId, session);
        const countedByMethod: Record<string, number> = {};
        for (const c of counted) countedByMethod[c.method] = c.amount;

        let divergenceTotal = 0;
        for (const method of Object.values(PaymentMethod)) {
          divergenceTotal += (countedByMethod[method] ?? 0) - (expectedByMethod[method] ?? 0);
        }

        const resumoPorTipo = await computeResumoPorTipo(tx, user.tenantId, session.unitId, session);
        if (Math.abs(divergenceTotal) > 0.01 && !notes?.trim()) {
          return { kind: 'justification' as const, divergenceTotal, expectedByMethod, resumoPorTipo };
        }

        const updateResult = await tx.cashSession.updateMany({
          where: { id, tenantId: user.tenantId, status: CashSessionStatus.ABERTO },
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
        if (updateResult.count !== 1) throw new CashResponseError('caixa_ja_fechado', 409);

        const updated = await tx.cashSession.findUnique({ where: { id } });
        if (!updated) throw new CashResponseError('nao_encontrado', 404);

        await writeAudit({
          tenantId: user.tenantId,
          userId: user.id,
          unitId: session.unitId,
          action: 'cash.closed',
          entity: 'CashSession',
          entityId: session.id,
          metadata: { divergenceTotal },
        }, tx);

        return { kind: 'closed' as const, session: updated, resumoPorTipo };
      });

      if (result.kind === 'justification') {
        return reply.code(400).send({ error: 'justificativa_obrigatoria', ...result });
      }
      return reply.send({ session: result.session, resumoPorTipo: result.resumoPorTipo });
    } catch (error) {
      if (error instanceof CashResponseError) return reply.code(error.statusCode).send({ error: error.code, ...error.payload });
      if (isSerializationConflict(error)) return reply.code(409).send({ error: 'caixa_ja_fechado' });
      throw error;
    }
  });

  app.post('/cash-sessions/:id/assisted-close', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = assistedCloseSessionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'confirmacao_obrigatoria' });
    }

    try {
      const updated = await runSerializable(async (tx) => {
        const session = await lockCashSession(tx, user.tenantId, id);
        if (!session) throw new CashResponseError('nao_encontrado', 404);
        if (!hasPermission(user, session.unitId, 'cash.manage')) throw new CashResponseError('sem_permissao', 403);
        if (session.status !== CashSessionStatus.ABERTO) throw new CashResponseError('caixa_ja_fechado', 409);
        if (!isAssistedCloseRequired(session.openedAt)) throw new CashResponseError('caixa_nao_antigo', 409);

        // This path intentionally only closes the session. Historical financial fields
        // are left untouched because the operator did not provide a new reconciliation.
        const updateResult = await tx.cashSession.updateMany({
          where: { id, tenantId: user.tenantId, status: CashSessionStatus.ABERTO },
          data: {
            status: CashSessionStatus.FECHADO,
            closedByUserId: user.id,
            closedAt: new Date(),
          },
        });
        if (updateResult.count !== 1) throw new CashResponseError('caixa_ja_fechado', 409);

        await writeAudit({
          tenantId: user.tenantId,
          userId: user.id,
          unitId: session.unitId,
          action: 'cash.assisted_closed',
          entity: 'CashSession',
          entityId: session.id,
          metadata: { preserveHistoricalValues: true },
        }, tx);

        const closed = await tx.cashSession.findUnique({ where: { id } });
        if (!closed) throw new CashResponseError('nao_encontrado', 404);
        return closed;
      });

      return reply.send({ session: updated });
    } catch (error) {
      if (error instanceof CashResponseError) return reply.code(error.statusCode).send({ error: error.code, ...error.payload });
      if (isSerializationConflict(error)) return reply.code(409).send({ error: 'caixa_ja_fechado' });
      throw error;
    }
  });
}
