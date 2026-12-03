import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, Prisma, PaymentMethod, RefundKind, SaleStatus } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { businessMonthRange, currentBusinessMonth } from '../lib/business-calendar';

const monthSchema = z.string().regex(/^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$/);
const MAX_UNRESOLVED_SCAN = 5000;
const DOCUMENTARY_CLOCK_SKEW_MS = 5 * 60 * 1000;
const listQuerySchema = z.object({
  mode: z.enum(['month', 'unresolved']).default('month'),
  unresolved: z.enum(['true', 'false']).optional(),
  month: monthSchema.optional(),
  unitId: z.preprocess((value) => value === '' ? undefined : value, z.string().uuid().optional()),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).max(1000000).default(0),
});
const idSchema = z.object({ paymentId: z.string().uuid() });
const refundIdSchema = z.object({ refundId: z.string().uuid() });
const moneySchema = z.number().finite().positive().max(99999999.99).refine(
  (value) => Math.abs(value * 100 - Math.round(value * 100)) < 0.000001,
  'Valor deve ter no maximo duas casas decimais',
);
const createRefundSchema = z.object({
  idempotencyKey: z.string().uuid(),
  amount: moneySchema,
  method: z.nativeEnum(PaymentMethod).refine((method) => method !== PaymentMethod.CREDIARIO),
  kind: z.nativeEnum(RefundKind),
  occurredAt: z.string().datetime({ offset: true }),
  reason: z.string().trim().min(3).max(500),
  reference: z.string().trim().min(1).max(200),
});
const reconcileSchema = z.object({ reference: z.string().trim().min(1).max(200) });
const voidSchema = z.object({ reason: z.string().trim().min(3).max(500) });

const paymentRelations = {
  sale: { select: { id: true, tenantId: true, unitId: true, type: true, status: true, saleDate: true,
    customer: { select: { name: true } },
  } },
  refunds: { orderBy: { createdAt: 'asc' } },
} as const;
const refundRelations = {
  payment: { select: {
    id: true,
    sale: { select: { id: true, tenantId: true, unitId: true, type: true, status: true, saleDate: true,
      customer: { select: { name: true } },
    } },
  } },
} as const;
type PaymentRow = Prisma.SalePaymentGetPayload<{ include: typeof paymentRelations }>;
type RefundRow = Prisma.PaymentRefundGetPayload<{ include: typeof refundRelations }>;
type RefundData = Prisma.PaymentRefundGetPayload<Record<string, never>>;

class ReconciliationError extends Error {
  constructor(public readonly code: string, public readonly statusCode: number, public readonly details?: Record<string, unknown>) {
    super(code);
  }
}

function toAmount(value: Prisma.Decimal | number | string | null | undefined): number {
  return Number(value ?? 0);
}

function activeRefundAmount(refunds: Array<{ amount: Prisma.Decimal; voidedAt: Date | null }>): Prisma.Decimal {
  return refunds.reduce((sum, refund) => refund.voidedAt ? sum : sum.plus(refund.amount), new Prisma.Decimal(0));
}

function scopedRefunds(payment: PaymentRow): PaymentRow['refunds'] {
  return payment.refunds.filter((refund) => refund.paymentId === payment.id &&
    refund.tenantId === payment.sale.tenantId && refund.unitId === payment.sale.unitId);
}

function paymentBalance(payment: PaymentRow) {
  const refunded = activeRefundAmount(scopedRefunds(payment));
  return {
    activeRefundAmount: toAmount(refunded),
    remainingRefundable: toAmount(Prisma.Decimal.max(new Prisma.Decimal(0), payment.amount.minus(refunded))),
  };
}

function reconciliation(at: Date | null, reference: string | null, byUserId: string | null) {
  return { status: at ? 'CONCILIADO' : 'PENDENTE', source: 'MANUAL', at, reference, byUserId };
}

function auditSafeText(value: string | null): string | null {
  if (value === null) return null;
  return value
    .replace(/\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, '[email]')
    .replace(/\b\d{3}[.\s-]?\d{3}[.\s-]?\d{3}[-.\s]?\d{2}\b/g, '[cpf]')
    .replace(/\b(?:\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9?\d{4}[\s.-]?\d{4}\b/g, '[telefone]')
    .replace(/\s+/g, ' ').trim().slice(0, 200);
}

function serializeRefund(refund: RefundData, payment?: RefundRow['payment']) {
  return {
    id: refund.id,
    paymentId: refund.paymentId,
    unitId: refund.unitId,
    saleId: payment?.sale.id ?? null,
    saleType: payment?.sale.type ?? null,
    saleStatus: payment?.sale.status ?? null,
    sale: payment ? { id: payment.sale.id, status: payment.sale.status, type: payment.sale.type,
      saleDate: payment.sale.saleDate, customer: { name: payment.sale.customer.name } } : null,
    amount: toAmount(refund.amount),
    method: refund.method,
    kind: refund.kind,
    occurredAt: refund.occurredAt,
    createdAt: refund.createdAt,
    reason: refund.reason,
    reference: refund.reference,
    createdByUserId: refund.createdByUserId,
    status: refund.voidedAt ? 'ANULADO' : 'ATIVO',
    reconciledAt: refund.reconciledAt,
    reconciliationReference: refund.reconciliationReference,
    voidedAt: refund.voidedAt,
    voidReason: refund.voidReason,
    reconciliation: reconciliation(refund.reconciledAt, refund.reconciliationReference, refund.reconciledByUserId),
    void: refund.voidedAt ? { at: refund.voidedAt, reason: refund.voidReason, byUserId: refund.voidedByUserId } : null,
  };
}

function serializePayment(payment: PaymentRow) {
  const balance = paymentBalance(payment);
  return {
    id: payment.id,
    saleId: payment.sale.id,
    unitId: payment.sale.unitId,
    saleType: payment.sale.type,
    saleStatus: payment.sale.status,
    method: payment.method,
    amount: toAmount(payment.amount),
    createdAt: payment.createdAt,
    sale: { id: payment.sale.id, status: payment.sale.status, type: payment.sale.type,
      saleDate: payment.sale.saleDate, customer: { name: payment.sale.customer.name } },
    reconciledAt: payment.reconciledAt,
    reconciliationReference: payment.reconciliationReference,
    reconciliation: reconciliation(payment.reconciledAt, payment.reconciliationReference, payment.reconciledByUserId),
    ...balance,
    activeRefundedAmount: balance.activeRefundAmount,
    remainingRefundableAmount: balance.remainingRefundable,
    refunds: scopedRefunds(payment).map((refund) => serializeRefund(refund, { id: payment.id, sale: payment.sale })),
  };
}

function allowedUnitIds(user: NonNullable<Parameters<typeof hasPermission>[0]>, code: string): string[] {
  return user.memberships.filter((membership) => hasPermission(user, membership.unitId, code))
    .map((membership) => membership.unitId);
}

function isRetryable(error: unknown, allowUnique = false): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === 'P2034' || (allowUnique && error.code === 'P2002'));
}

async function runSerializable<T>(work: (tx: Prisma.TransactionClient) => Promise<T>, allowUnique = false): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await prisma.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (!isRetryable(error, allowUnique) || attempt === 2) throw error;
    }
  }
  throw new Error('transacao_nao_concluida');
}

async function lockPayment(tx: Prisma.TransactionClient, tenantId: string, paymentId: string): Promise<PaymentRow> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT sp."id" FROM "sale_payments" sp
    JOIN "sales" s ON s."id" = sp."saleId"
    WHERE sp."id" = ${paymentId}::uuid AND s."tenantId" = ${tenantId}::uuid
    FOR UPDATE OF sp
  `);
  if (rows.length === 0) throw new ReconciliationError('nao_encontrado', 404);
  const payment = await tx.salePayment.findFirst({
    where: { id: paymentId, sale: { tenantId } },
    include: paymentRelations,
  });
  if (!payment) throw new ReconciliationError('nao_encontrado', 404);
  return payment;
}

async function lockRefund(tx: Prisma.TransactionClient, tenantId: string, refundId: string): Promise<RefundData> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT "id" FROM "payment_refunds"
    WHERE "id" = ${refundId}::uuid AND "tenantId" = ${tenantId}::uuid
    FOR UPDATE
  `);
  if (rows.length === 0) throw new ReconciliationError('nao_encontrado', 404);
  const refund = await tx.paymentRefund.findFirst({ where: { id: refundId, tenantId } });
  if (!refund) throw new ReconciliationError('nao_encontrado', 404);
  return refund;
}

async function checkClosedCashForVoid(tx: Prisma.TransactionClient, tenantId: string, unitId: string, createdAt: Date): Promise<void> {
  // Lock matching sessions so a concurrent close cannot race the historical-cash guard.
  const sessions = await tx.$queryRaw<Array<{ id: string; status: string; closedAt: Date | null }>>(Prisma.sql`
    SELECT "id", "status", "closedAt" FROM "cash_sessions"
    WHERE "tenantId" = ${tenantId}::uuid AND "unitId" = ${unitId}::uuid
      AND "openedAt" <= ${createdAt}
      AND ("closedAt" IS NULL OR "closedAt" >= ${createdAt})
    FOR UPDATE
  `);
  if (sessions.some((session) => session.status === 'FECHADO' && (!session.closedAt || session.closedAt >= createdAt))) {
    throw new ReconciliationError('estorno_em_caixa_fechado', 409, {
      message: 'O estorno pertence a um caixa ja fechado; solicite um ajuste auditado ao responsavel financeiro.',
    });
  }
}

function sendError(reply: { code: (status: number) => { send: (payload: unknown) => unknown } }, error: unknown) {
  if (error instanceof ReconciliationError) {
    return reply.code(error.statusCode).send({ error: error.code, ...error.details });
  }
  if (isRetryable(error, true)) return reply.code(409).send({ error: 'conflito_concorrente' });
  throw error;
}

export async function paymentReconciliationRoutes(app: FastifyInstance): Promise<void> {
  app.get('/finance/reconciliation', { preHandler: requireAuth }, async (request, reply) => {
    const parsed = listQuerySchema.safeParse(request.query);
    if (!parsed.success) return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    const user = request.currentUser!;
    const { unitId, limit, offset } = parsed.data;
    const mode = parsed.data.unresolved === 'true' ? 'unresolved' : parsed.data.mode;
    const unitIds = allowedUnitIds(user, 'financial.view');
    if (unitIds.length === 0 || (unitId && !unitIds.includes(unitId))) return reply.code(403).send({ error: 'sem_permissao' });
    const scopedUnitIds = unitId ? [unitId] : unitIds;
    const period = {
      mode,
      month: mode === 'month' ? (parsed.data.month ?? currentBusinessMonth()) : null,
      unitId: unitId ?? null,
      timeZone: 'America/Fortaleza',
      refundDateBasis: 'createdAt',
    };

    if (mode === 'unresolved') {
      const candidates = await prisma.salePayment.findMany({
        where: { method: { not: PaymentMethod.CREDIARIO }, sale: {
          tenantId: user.tenantId, unitId: { in: scopedUnitIds }, status: SaleStatus.CANCELADA,
        } },
        include: paymentRelations,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: MAX_UNRESOLVED_SCAN + 1,
      });
      const truncated = candidates.length > MAX_UNRESOLVED_SCAN;
      const unresolved = candidates.slice(0, MAX_UNRESOLVED_SCAN).filter((payment) => {
        const refunded = activeRefundAmount(scopedRefunds(payment));
        return !refunded.equals(payment.amount) || !payment.reconciledAt ||
          scopedRefunds(payment).some((refund) => !refund.voidedAt && !refund.reconciledAt);
      });
      const unresolvedRefunds = unresolved.flatMap((payment) => scopedRefunds(payment)
        .filter((refund) => !refund.voidedAt && !refund.reconciledAt)
        .map((refund) => serializeRefund(refund, { id: payment.id, sale: payment.sale })));
      return reply.send({
        period,
        totalCount: unresolved.length,
        totalCountIsExact: !truncated,
        pagination: { limit, offset, paymentTotalCount: unresolved.length, refundTotalCount: unresolvedRefunds.length,
          truncated, scanLimit: MAX_UNRESOLVED_SCAN },
        payments: unresolved.slice(offset, offset + limit).map(serializePayment),
        refunds: unresolvedRefunds.slice(offset, offset + limit),
        summary: null,
      });
    }

    const [year, monthNumber] = period.month!.split('-').map(Number);
    const range = businessMonthRange(year, monthNumber);
    const paymentWhere: Prisma.SalePaymentWhereInput = {
      method: { not: PaymentMethod.CREDIARIO },
      createdAt: { gte: range.start, lt: range.end },
      sale: { tenantId: user.tenantId, unitId: { in: scopedUnitIds } },
    };
    const refundWhere: Prisma.PaymentRefundWhereInput = {
      tenantId: user.tenantId,
      unitId: { in: scopedUnitIds },
      createdAt: { gte: range.start, lt: range.end },
      payment: { sale: { tenantId: user.tenantId, unitId: { in: scopedUnitIds } } },
    };
    const [payments, paymentTotalCount, paymentSum, refunds, refundTotalCount, refundSum] = await Promise.all([
      prisma.salePayment.findMany({ where: paymentWhere, include: paymentRelations,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: offset, take: limit }),
      prisma.salePayment.count({ where: paymentWhere }),
      prisma.salePayment.aggregate({ where: paymentWhere, _sum: { amount: true } }),
      prisma.paymentRefund.findMany({ where: refundWhere, include: refundRelations,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: offset, take: limit }),
      prisma.paymentRefund.count({ where: refundWhere }),
      prisma.paymentRefund.aggregate({ where: { ...refundWhere, voidedAt: null }, _sum: { amount: true } }),
    ]);
    const paymentsRegistered = toAmount(paymentSum._sum.amount);
    const refundsRegisteredActive = toAmount(refundSum._sum.amount);
    return reply.send({
      period,
      totalCount: paymentTotalCount,
      pagination: { limit, offset, paymentTotalCount, refundTotalCount },
      payments: payments.map(serializePayment),
      refunds: refunds.map((refund) => serializeRefund(refund, refund.payment)),
      summary: { paymentsRegistered, refundsRegisteredActive, netRegistered: paymentsRegistered - refundsRegisteredActive },
    });
  });

  app.post('/finance/payments/:paymentId/refunds', { preHandler: requireAuth }, async (request, reply) => {
    const params = idSchema.safeParse(request.params);
    const parsed = createRefundSchema.safeParse(request.body);
    if (!params.success || !parsed.success) return reply.code(400).send({ error: 'dados_invalidos' });
    const user = request.currentUser!;
    if (allowedUnitIds(user, 'financial.manage').length === 0) return reply.code(403).send({ error: 'sem_permissao' });
    const { paymentId } = params.data;
    const input = parsed.data;
    const amount = new Prisma.Decimal((Math.round(input.amount * 100) / 100).toFixed(2));
    const occurredAt = new Date(input.occurredAt);
    if (occurredAt.getTime() > Date.now() + DOCUMENTARY_CLOCK_SKEW_MS) {
      return reply.code(400).send({ error: 'data_ocorrencia_futura' });
    }

    try {
      const result = await runSerializable(async (tx) => {
        const payment = await lockPayment(tx, user.tenantId, paymentId);
        if (!hasPermission(user, payment.sale.unitId, 'financial.manage')) throw new ReconciliationError('sem_permissao', 403);
        if (payment.sale.status !== SaleStatus.CANCELADA || payment.method === PaymentMethod.CREDIARIO) {
          throw new ReconciliationError('pagamento_nao_elegivel', 409);
        }
        const existing = await tx.paymentRefund.findUnique({
          where: { tenantId_idempotencyKey: { tenantId: user.tenantId, idempotencyKey: input.idempotencyKey } },
        });
        if (existing) {
          if (existing.paymentId !== paymentId || !existing.amount.equals(amount) || existing.method !== input.method ||
            existing.kind !== input.kind || existing.occurredAt.getTime() !== occurredAt.getTime() ||
            existing.reason !== input.reason || existing.reference !== (input.reference ?? null)) {
            throw new ReconciliationError('chave_idempotencia_conflitante', 409);
          }
          return { refund: existing, payment, created: false };
        }
        const remaining = payment.amount.minus(activeRefundAmount(scopedRefunds(payment)));
        if (remaining.lessThan(amount)) throw new ReconciliationError('valor_excede_pagamento', 409, {
          availableAmount: toAmount(Prisma.Decimal.max(new Prisma.Decimal(0), remaining)),
        });
        const refund = await tx.paymentRefund.create({ data: {
          tenantId: user.tenantId,
          unitId: payment.sale.unitId,
          paymentId,
          idempotencyKey: input.idempotencyKey,
          amount,
          method: input.method,
          kind: input.kind,
          occurredAt,
          reason: input.reason,
          reference: input.reference ?? null,
          createdByUserId: user.id,
        } });
        await writeAudit({
          tenantId: user.tenantId, userId: user.id, unitId: payment.sale.unitId,
          action: 'payment.refund_registered', entity: 'PaymentRefund', entityId: refund.id,
          metadata: { paymentId, amount: amount.toFixed(2), method: input.method, kind: input.kind,
            occurredAt: occurredAt.toISOString(), reason: auditSafeText(input.reason),
            reference: auditSafeText(input.reference ?? null) },
        }, tx);
        return { refund, payment, created: true };
      }, true);
      const refunded = activeRefundAmount(scopedRefunds(result.payment)).plus(result.created ? result.refund.amount : 0);
      const activeRefundedAmount = toAmount(refunded);
      const remainingRefundableAmount = toAmount(Prisma.Decimal.max(new Prisma.Decimal(0), result.payment.amount.minus(refunded)));
      return reply.code(result.created ? 201 : 200).send({
        refund: serializeRefund(result.refund, { id: result.payment.id, sale: result.payment.sale }),
        payment: {
          id: result.payment.id,
          activeRefundAmount: activeRefundedAmount,
          remainingRefundable: remainingRefundableAmount,
          activeRefundedAmount,
          remainingRefundableAmount,
        },
      });
    } catch (error) { return sendError(reply, error); }
  });

  app.post('/finance/payments/:paymentId/reconcile', { preHandler: requireAuth }, async (request, reply) => {
    const params = idSchema.safeParse(request.params);
    const parsed = reconcileSchema.safeParse(request.body);
    if (!params.success || !parsed.success) return reply.code(400).send({ error: 'dados_invalidos' });
    const user = request.currentUser!;
    if (allowedUnitIds(user, 'financial.manage').length === 0) return reply.code(403).send({ error: 'sem_permissao' });
    try {
      const payment = await runSerializable(async (tx) => {
        const current = await lockPayment(tx, user.tenantId, params.data.paymentId);
        if (!hasPermission(user, current.sale.unitId, 'financial.manage')) throw new ReconciliationError('sem_permissao', 403);
        if (current.method === PaymentMethod.CREDIARIO) throw new ReconciliationError('pagamento_nao_elegivel', 409);
        if (current.reconciledAt) {
          if (current.reconciliationReference !== parsed.data.reference) throw new ReconciliationError('conciliacao_conflitante', 409);
          return current;
        }
        const updated = await tx.salePayment.update({ where: { id: current.id }, data: {
          reconciledAt: new Date(), reconciliationReference: parsed.data.reference, reconciledByUserId: user.id,
        }, include: paymentRelations });
        await writeAudit({ tenantId: user.tenantId, userId: user.id, unitId: current.sale.unitId,
          action: 'payment.reconciled', entity: 'SalePayment', entityId: current.id,
          metadata: { reference: auditSafeText(parsed.data.reference) },
        }, tx);
        return updated;
      });
      return reply.send({ payment: serializePayment(payment) });
    } catch (error) { return sendError(reply, error); }
  });

  app.post('/finance/refunds/:refundId/reconcile', { preHandler: requireAuth }, async (request, reply) => {
    const params = refundIdSchema.safeParse(request.params);
    const parsed = reconcileSchema.safeParse(request.body);
    if (!params.success || !parsed.success) return reply.code(400).send({ error: 'dados_invalidos' });
    const user = request.currentUser!;
    if (allowedUnitIds(user, 'financial.manage').length === 0) return reply.code(403).send({ error: 'sem_permissao' });
    try {
      const result = await runSerializable(async (tx) => {
        const preliminary = await tx.paymentRefund.findFirst({ where: { id: params.data.refundId, tenantId: user.tenantId } });
        if (!preliminary) throw new ReconciliationError('nao_encontrado', 404);
        const payment = await lockPayment(tx, user.tenantId, preliminary.paymentId);
        if (!hasPermission(user, payment.sale.unitId, 'financial.manage')) throw new ReconciliationError('sem_permissao', 403);
        const refund = await lockRefund(tx, user.tenantId, preliminary.id);
        if (refund.unitId !== payment.sale.unitId || refund.paymentId !== payment.id) throw new ReconciliationError('nao_encontrado', 404);
        if (refund.voidedAt) throw new ReconciliationError('estorno_anulado', 409);
        if (refund.reconciledAt) {
          if (refund.reconciliationReference !== parsed.data.reference) throw new ReconciliationError('conciliacao_conflitante', 409);
          return { refund, payment };
        }
        const updated = await tx.paymentRefund.update({ where: { id: refund.id }, data: {
          reconciledAt: new Date(), reconciliationReference: parsed.data.reference, reconciledByUserId: user.id,
        } });
        await writeAudit({ tenantId: user.tenantId, userId: user.id, unitId: refund.unitId,
          action: 'payment.refund_reconciled', entity: 'PaymentRefund', entityId: refund.id,
          metadata: { paymentId: payment.id, reference: auditSafeText(parsed.data.reference) },
        }, tx);
        return { refund: updated, payment };
      });
      return reply.send({ refund: serializeRefund(result.refund, { id: result.payment.id, sale: result.payment.sale }) });
    } catch (error) { return sendError(reply, error); }
  });

  app.post('/finance/refunds/:refundId/void', { preHandler: requireAuth }, async (request, reply) => {
    const params = refundIdSchema.safeParse(request.params);
    const parsed = voidSchema.safeParse(request.body);
    if (!params.success || !parsed.success) return reply.code(400).send({ error: 'dados_invalidos' });
    const user = request.currentUser!;
    if (allowedUnitIds(user, 'financial.manage').length === 0) return reply.code(403).send({ error: 'sem_permissao' });
    try {
      const result = await runSerializable(async (tx) => {
        const preliminary = await tx.paymentRefund.findFirst({ where: { id: params.data.refundId, tenantId: user.tenantId } });
        if (!preliminary) throw new ReconciliationError('nao_encontrado', 404);
        const payment = await lockPayment(tx, user.tenantId, preliminary.paymentId);
        if (!hasPermission(user, payment.sale.unitId, 'financial.manage')) throw new ReconciliationError('sem_permissao', 403);
        const refund = await lockRefund(tx, user.tenantId, preliminary.id);
        if (refund.unitId !== payment.sale.unitId || refund.paymentId !== payment.id) throw new ReconciliationError('nao_encontrado', 404);
        if (refund.voidedAt) {
          if (refund.voidReason !== parsed.data.reason) throw new ReconciliationError('anulacao_conflitante', 409);
          return { refund, payment, voided: false };
        }
        if (refund.reconciledAt) throw new ReconciliationError('estorno_conciliado', 409);
        await checkClosedCashForVoid(tx, user.tenantId, refund.unitId, refund.createdAt);
        const updated = await tx.paymentRefund.update({ where: { id: refund.id }, data: {
          voidedAt: new Date(), voidReason: parsed.data.reason, voidedByUserId: user.id,
        } });
        await writeAudit({ tenantId: user.tenantId, userId: user.id, unitId: refund.unitId,
          action: 'payment.refund_voided', entity: 'PaymentRefund', entityId: refund.id,
          metadata: { paymentId: payment.id, reason: auditSafeText(parsed.data.reason) },
        }, tx);
        return { refund: updated, payment, voided: true };
      });
      const refunded = activeRefundAmount(scopedRefunds(result.payment)).minus(result.voided ? result.refund.amount : 0);
      const activeRefundedAmount = toAmount(refunded);
      const remainingRefundableAmount = toAmount(Prisma.Decimal.max(new Prisma.Decimal(0), result.payment.amount.minus(refunded)));
      return reply.send({
        refund: serializeRefund(result.refund, { id: result.payment.id, sale: result.payment.sale }),
        payment: {
          id: result.payment.id,
          activeRefundAmount: activeRefundedAmount,
          remainingRefundable: remainingRefundableAmount,
          activeRefundedAmount,
          remainingRefundableAmount,
        },
      });
    } catch (error) { return sendError(reply, error); }
  });
}
