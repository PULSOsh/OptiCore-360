import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, CouponDiscountType } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';

const createCouponSchema = z.object({
  unitId: z.string().uuid(),
  code: z.string().min(2).transform((v) => v.trim().toUpperCase()),
  description: z.string().optional(),
  discountType: z.nativeEnum(CouponDiscountType).default(CouponDiscountType.PERCENTUAL),
  discountValue: z.number().min(0.01),
  validFrom: z.string().datetime().optional(),
  validUntil: z.string().datetime().optional(),
  maxUses: z.number().int().min(1).optional(),
});

const updateCouponStatusSchema = z.object({
  isActive: z.boolean(),
});

export async function couponRoutes(app: FastifyInstance): Promise<void> {
  app.get('/coupons', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = user.memberships.filter((m) => hasPermission(user, m.unitId, 'marketing.view')).map((m) => m.unitId);
    if (unitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const coupons = await prisma.coupon.findMany({
      where: { tenantId: user.tenantId, unitId: { in: unitIds } },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({ coupons });
  });

  app.post('/coupons', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = createCouponSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const { unitId, code } = parsed.data;
    if (!hasPermission(user, unitId, 'marketing.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const existing = await prisma.coupon.findUnique({ where: { tenantId_code: { tenantId: user.tenantId, code } } });
    if (existing) {
      return reply.code(409).send({ error: 'codigo_ja_existe' });
    }

    const { description, discountType, discountValue, validFrom, validUntil, maxUses } = parsed.data;
    const coupon = await prisma.coupon.create({
      data: {
        tenantId: user.tenantId,
        unitId,
        code,
        description,
        discountType,
        discountValue,
        validFrom: validFrom ? new Date(validFrom) : undefined,
        validUntil: validUntil ? new Date(validUntil) : undefined,
        maxUses,
      },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId,
      action: 'coupon.created',
      entity: 'Coupon',
      entityId: coupon.id,
    });

    return reply.code(201).send({ coupon });
  });

  app.patch('/coupons/:id/status', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateCouponStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }

    const coupon = await prisma.coupon.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!coupon) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, coupon.unitId, 'marketing.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const updated = await prisma.coupon.update({ where: { id }, data: { isActive: parsed.data.isActive } });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: coupon.unitId,
      action: 'coupon.status_changed',
      entity: 'Coupon',
      entityId: id,
      metadata: { isActive: parsed.data.isActive },
    });

    return reply.send({ coupon: updated });
  });
}
