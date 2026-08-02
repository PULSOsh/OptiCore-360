import { prisma, NotificationType } from '@opticore/database';

interface CreateNotificationParams {
  tenantId: string;
  unitId?: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
}

export async function createNotification(params: CreateNotificationParams): Promise<void> {
  await prisma.notification.create({ data: params });
}
