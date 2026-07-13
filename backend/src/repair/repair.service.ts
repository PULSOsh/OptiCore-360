import { prisma } from '../prisma';
import { createTimelineEvent } from '../timeline/timeline.service';
import { captureSnapshot, markDocumentCancelledByReference } from '../documents/document.service';
import { REPAIR_STATUS, RepairDomainError, type RepairInput, type RepairStatus } from './repair.types';
import { canTransition, validateRepairInput } from './repair.validation';
const include = { customer: true, events: { orderBy: { occurredAt: 'desc' as const } } };
function startOfToday() { const date = new Date(); date.setHours(0,0,0,0); return date; }
async function numberForRepair() { const year = new Date().getFullYear(); const count = await prisma.repairOrder.count({ where: { createdAt: { gte: new Date(year, 0, 1) } } }); return `OS-${year}-${String(count + 1).padStart(4, '0')}`; }
function data(input: RepairInput) { return { customerId: input.customerId, itemType: input.itemType, itemDescription: input.itemDescription.trim(), reportedIssue: input.reportedIssue.trim(), intakeCondition: input.intakeCondition?.trim() || null, diagnosis: input.diagnosis?.trim() || null, assignedTo: input.assignedTo?.trim() || null, expectedReadyAt: input.expectedReadyAt ? new Date(input.expectedReadyAt) : null, estimateCents: Math.max(0, Number(input.estimateCents) || 0), notes: input.notes?.trim() || null }; }
export async function listRepairOrders() { return prisma.repairOrder.findMany({ include, orderBy: { createdAt: 'desc' } }); }
export async function getRepairOrder(id: string) { const order = await prisma.repairOrder.findUnique({ where: { id }, include }); if (!order) throw new RepairDomainError('NOT_FOUND', 'OS de conserto não encontrada.', 404); return order; }
export async function createRepairOrder(input: RepairInput, actorName?: string) { validateRepairInput(input); return prisma.$transaction(async tx => { const number = await numberForRepair(); const order = await tx.repairOrder.create({ data: { number, status: REPAIR_STATUS.RECEIVED, ...data(input) }, include }); await tx.repairOrderEvent.create({ data: { repairOrderId: order.id, type: 'CREATED', toStatus: order.status, description: 'OS recebida para análise.', actorName: actorName || null } }); await createTimelineEvent(tx, { customerId: order.customerId, type: 'repair_order', title: `OS ${order.number} recebida`, summary: order.reportedIssue, status: order.status, responsibleName: actorName || 'Não informado', sourceType: 'RepairOrder', sourceId: order.id, occurredAt: order.createdAt }); return getRepairOrder(order.id); }); }
export async function updateRepairOrder(id: string, input: Partial<RepairInput>) { await getRepairOrder(id); return prisma.repairOrder.update({ where: { id }, data: data({ customerId: input.customerId || '', itemType: input.itemType || 'OTHER', itemDescription: input.itemDescription || '', reportedIssue: input.reportedIssue || '', ...input } as RepairInput), include }); }
export async function approveRepairOrder(id: string, approvedCents: number, waived: boolean, notes?: string, actorName?: string) { const current = await getRepairOrder(id); if (current.status !== REPAIR_STATUS.AWAITING_APPROVAL) throw new RepairDomainError('INVALID_TRANSITION', 'A OS não está aguardando aprovação.', 409); if (!waived && (!Number.isInteger(approvedCents) || approvedCents < 0)) throw new RepairDomainError('VALIDATION_ERROR', 'Informe o valor aprovado.'); return prisma.$transaction(async tx => { const order = await tx.repairOrder.update({ where: { id }, data: { approvedCents: waived ? null : approvedCents, quoteWaived: waived, approvalAt: new Date(), approvalNotes: notes?.trim() || null } }); await tx.repairOrderEvent.create({ data: { repairOrderId: id, type: waived ? 'QUOTE_WAIVED' : 'APPROVED', description: waived ? 'Orçamento dispensado.' : 'Orçamento aprovado.', actorName: actorName || null } }); return order; }); }
export async function transitionRepairOrder(id: string, target: RepairStatus, reason?: string, actorName?: string, storeId?: string, actorId?: string) {
  const current = await getRepairOrder(id);
  if (!canTransition(current.status as RepairStatus, target)) throw new RepairDomainError('INVALID_TRANSITION', 'Transição de status não permitida.', 409);
  if (target === REPAIR_STATUS.CANCELLED && !reason?.trim()) throw new RepairDomainError('VALIDATION_ERROR', 'Informe o motivo do cancelamento.');
  if (target === REPAIR_STATUS.IN_PROGRESS && !current.quoteWaived && !current.approvalAt) throw new RepairDomainError('INVALID_TRANSITION', 'Aprovação do orçamento é obrigatória.', 409);
  
  return prisma.$transaction(async tx => {
    const order = await tx.repairOrder.update({
      where: { id },
      data: {
        status: target,
        cancelReason: target === REPAIR_STATUS.CANCELLED ? reason!.trim() : null,
        deliveredAt: target === REPAIR_STATUS.DELIVERED ? new Date() : null,
        deliveredBy: target === REPAIR_STATUS.DELIVERED ? actorName || null : null
      },
      include
    });
    
    await tx.repairOrderEvent.create({
      data: {
        repairOrderId: id,
        type: 'STATUS_CHANGED',
        fromStatus: current.status,
        toStatus: target,
        description: target === REPAIR_STATUS.CANCELLED ? `Cancelada: ${reason}` : `Status alterado para ${target}.`,
        actorName: actorName || null
      }
    });
    
    await createTimelineEvent(tx, {
      customerId: order.customerId,
      type: 'repair_order_status',
      title: `OS ${order.number} atualizada`,
      summary: target === REPAIR_STATUS.CANCELLED ? reason! : `Novo status: ${target}.`,
      status: target,
      responsibleName: actorName || 'Não informado',
      sourceType: 'RepairOrder',
      sourceId: id,
      occurredAt: new Date()
    });

    if (storeId) {
      if (target === REPAIR_STATUS.DELIVERED) {
        await captureSnapshot({
          storeId,
          type: 'REPAIR_ORDER',
          referenceType: 'RepairOrder',
          referenceId: id,
          data: order,
          actorId: actorId || null,
          tx,
        });
      } else if (target === REPAIR_STATUS.CANCELLED) {
        await markDocumentCancelledByReference('RepairOrder', id, actorId, tx);
      }
    }

    return order;
  });
}
export async function listUnifiedOS(search?: string) { const [repairs, sales] = await Promise.all([listRepairOrders(), prisma.order.findMany({ where: { osNumber: { not: null }, deletedAt: null }, include: { customer: true }, orderBy: { date: 'desc' } })]); const items = [...repairs.map(o => ({ id: o.id, origin: 'REPAIR' as const, number: o.number, customer: o.customer, summary: o.reportedIssue, status: o.status, expectedAt: o.expectedReadyAt, amountCents: o.approvedCents ?? o.estimateCents, editable: true })), ...sales.map(o => ({ id: o.id, origin: 'SALE' as const, number: o.osNumber!, customer: o.customer, summary: o.product, status: o.status, expectedAt: o.expectedDelivery, amountCents: o.totalCents || Math.round(o.value * 100), editable: false }))].filter(o => !search || `${o.number} ${o.customer.name} ${o.summary}`.toLowerCase().includes(search.toLowerCase())); const open = repairs.filter(o => o.status !== REPAIR_STATUS.DELIVERED && o.status !== REPAIR_STATUS.CANCELLED); return { items, metrics: { open: open.length, awaitingApproval: repairs.filter(o => o.status === REPAIR_STATUS.AWAITING_APPROVAL).length, ready: repairs.filter(o => o.status === REPAIR_STATUS.READY_FOR_PICKUP).length, overdue: open.filter(o => o.expectedReadyAt && o.expectedReadyAt < startOfToday()).length } }; }