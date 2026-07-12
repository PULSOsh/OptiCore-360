import type { Prisma } from '@prisma/client';

export interface TimelineEventInput {
  customerId: string;
  type: string;
  title: string;
  summary: string;
  sourceType: string;
  sourceId: string;
  occurredAt?: Date;
  status?: string;
  responsibleName?: string;
}

export function createTimelineEvent(transaction: Prisma.TransactionClient, input: TimelineEventInput) {
  return transaction.customerTimelineEvent.create({
    data: {
      customerId: input.customerId,
      type: input.type,
      title: input.title,
      summary: input.summary,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      ...(input.occurredAt ? { occurredAt: input.occurredAt } : {}),
      ...(input.status ? { status: input.status } : {}),
      ...(input.responsibleName ? { responsibleName: input.responsibleName } : {}),
    },
  });
}

