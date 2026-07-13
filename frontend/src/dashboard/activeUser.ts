import type { ScheduleConsultant } from '../calendar/schedule.constants';
import { listConsultants } from '../services/scheduleApi';

export const ACTIVE_USER = {
  name: 'Sofia Consultora',
  role: 'CONSULTANT',
} as const;

export type ActiveUser = typeof ACTIVE_USER;

export function normalizeUserName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('pt-BR');
}

export function findActiveConsultant(
  consultants: ScheduleConsultant[],
  activeUser: ActiveUser = ACTIVE_USER,
): ScheduleConsultant | null {
  const normalizedActiveName = normalizeUserName(activeUser.name);

  return consultants.find((consultant) => normalizeUserName(consultant.name) === normalizedActiveName) ?? null;
}

export async function resolveActiveUser(): Promise<ScheduleConsultant | null> {
  return findActiveConsultant(await listConsultants());
}
