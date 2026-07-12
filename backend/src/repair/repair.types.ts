export const REPAIR_STATUS = { RECEIVED: 'RECEIVED', ANALYSIS: 'ANALYSIS', AWAITING_APPROVAL: 'AWAITING_APPROVAL', IN_PROGRESS: 'IN_PROGRESS', READY_FOR_PICKUP: 'READY_FOR_PICKUP', DELIVERED: 'DELIVERED', CANCELLED: 'CANCELLED' } as const;
export type RepairStatus = (typeof REPAIR_STATUS)[keyof typeof REPAIR_STATUS];
export const REPAIR_ITEM_TYPE = { FRAME: 'FRAME', LENS: 'LENS', COMPLETE_GLASSES: 'COMPLETE_GLASSES', OTHER: 'OTHER' } as const;
export type RepairItemType = (typeof REPAIR_ITEM_TYPE)[keyof typeof REPAIR_ITEM_TYPE];
export class RepairDomainError extends Error { constructor(readonly code: string, message: string, readonly status = 400) { super(message); } }
export type RepairInput = { customerId: string; itemType: RepairItemType; itemDescription: string; reportedIssue: string; intakeCondition?: string; diagnosis?: string; assignedTo?: string; expectedReadyAt?: string; estimateCents?: number; notes?: string };