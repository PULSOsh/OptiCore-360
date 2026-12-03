import type { FastifyInstance } from 'fastify';
import {
  prisma,
  CashSessionStatus,
  SaleStatus,
  ServiceOrderStatus,
} from '@opticore/database';
import { hasPermission, requireAuth } from '../lib/auth-guard';

const OPEN_SERVICE_ORDER_STATUSES = {
  notIn: [ServiceOrderStatus.ENTREGUE, ServiceOrderStatus.CANCELADA],
};

export async function operationsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/operations/health', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const memberships = user.memberships;
    const serviceOrderUnitIds = memberships
      .filter((membership) => hasPermission(user, membership.unitId, 'serviceorder.view'))
      .map((membership) => membership.unitId);
    const cashUnitIds = memberships
      .filter((membership) => hasPermission(user, membership.unitId, 'cash.view'))
      .map((membership) => membership.unitId);
    const customerUnitIds = memberships
      .filter((membership) => hasPermission(user, membership.unitId, 'customer.view'))
      .map((membership) => membership.unitId);
    const financialUnitIds = memberships
      .filter((membership) => hasPermission(user, membership.unitId, 'financial.view'))
      .map((membership) => membership.unitId);

    const now = new Date();
    const cashAttentionBefore = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [
      openCashSessions,
      oldOpenCashSessions,
      openServiceOrders,
      overdueServiceOrders,
      serviceOrdersWithoutDeadline,
      overdueServiceOrderItems,
      customersWithoutPhone,
      customersWithoutConsent,
      pendingSales,
    ] = await Promise.all([
      cashUnitIds.length
        ? prisma.cashSession.count({
            where: { tenantId: user.tenantId, unitId: { in: cashUnitIds }, status: CashSessionStatus.ABERTO },
          })
        : 0,
      cashUnitIds.length
        ? prisma.cashSession.count({
            where: {
              tenantId: user.tenantId,
              unitId: { in: cashUnitIds },
              status: CashSessionStatus.ABERTO,
              openedAt: { lt: cashAttentionBefore },
            },
          })
        : 0,
      serviceOrderUnitIds.length
        ? prisma.serviceOrder.count({
            where: {
              tenantId: user.tenantId,
              unitId: { in: serviceOrderUnitIds },
              status: OPEN_SERVICE_ORDER_STATUSES,
              archivedAt: null,
            },
          })
        : 0,
      serviceOrderUnitIds.length
        ? prisma.serviceOrder.count({
            where: {
              tenantId: user.tenantId,
              unitId: { in: serviceOrderUnitIds },
              status: OPEN_SERVICE_ORDER_STATUSES,
              archivedAt: null,
              expectedDate: { lt: now },
            },
          })
        : 0,
      serviceOrderUnitIds.length
        ? prisma.serviceOrder.count({
            where: {
              tenantId: user.tenantId,
              unitId: { in: serviceOrderUnitIds },
              status: OPEN_SERVICE_ORDER_STATUSES,
              archivedAt: null,
              expectedDate: null,
            },
          })
        : 0,
      serviceOrderUnitIds.length
        ? prisma.serviceOrder.findMany({
            where: {
              tenantId: user.tenantId,
              unitId: { in: serviceOrderUnitIds },
              status: OPEN_SERVICE_ORDER_STATUSES,
              archivedAt: null,
              expectedDate: { lt: now },
            },
            orderBy: { expectedDate: 'asc' },
            take: 8,
            select: {
              id: true,
              status: true,
              workflow: true,
              expectedDate: true,
              customer: { select: { name: true } },
              unit: { select: { name: true } },
            },
          })
        : [],
      customerUnitIds.length
        ? prisma.customer.count({
            where: {
              tenantId: user.tenantId,
              unitId: { in: customerUnitIds },
              isActive: true,
              OR: [{ phone: null }, { phone: '' }],
            },
          })
        : 0,
      customerUnitIds.length
        ? prisma.customer.count({
            where: {
              tenantId: user.tenantId,
              unitId: { in: customerUnitIds },
              isActive: true,
              OR: [
                { personalDataConsent: 'NAO_INFORMADO' },
                { clinicalDataConsent: 'NAO_INFORMADO' },
                { marketingConsent: 'NAO_INFORMADO' },
              ],
            },
          })
        : 0,
      financialUnitIds.length
        ? prisma.sale.count({
            where: {
              tenantId: user.tenantId,
              unitId: { in: financialUnitIds },
              status: { in: [SaleStatus.ABERTA, SaleStatus.PARCIAL] },
            },
          })
        : 0,
    ]);

    return reply.send({
      generatedAt: now.toISOString(),
      cash: {
        open: openCashSessions,
        requiringAttention: oldOpenCashSessions,
      },
      serviceOrders: {
        open: openServiceOrders,
        overdue: overdueServiceOrders,
        withoutDeadline: serviceOrdersWithoutDeadline,
        overdueItems: overdueServiceOrderItems,
      },
      customers: {
        withoutPhone: customersWithoutPhone,
        withoutConsent: customersWithoutConsent,
      },
      sales: {
        openOrPartial: pendingSales,
      },
    });
  });
}
