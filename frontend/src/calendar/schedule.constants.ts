import type { Customer } from '../types';

export const APPOINTMENT_ORIGIN = {
  INTERNAL: 'INTERNAL',
  EXTERNAL: 'EXTERNAL',
} as const;

export type AppointmentOrigin =
  (typeof APPOINTMENT_ORIGIN)[keyof typeof APPOINTMENT_ORIGIN];

export const APPOINTMENT_STATUS = {
  REQUESTED: 'REQUESTED',
  AWAITING_CONFIRMATION: 'AWAITING_CONFIRMATION',
  CONFIRMED: 'CONFIRMED',
  REALIZED: 'REALIZED',
  PRESCRIPTION_PENDING: 'PRESCRIPTION_PENDING',
  COMPLETED: 'COMPLETED',
  NO_SHOW: 'NO_SHOW',
  CANCELLED: 'CANCELLED',
} as const;

export type AppointmentStatus =
  (typeof APPOINTMENT_STATUS)[keyof typeof APPOINTMENT_STATUS];

export const APPOINTMENT_TYPE = {
  INTERNAL_CONSULTATION: 'INTERNAL_CONSULTATION',
  EXTERNAL_CONSULTATION: 'EXTERNAL_CONSULTATION',
  EXAM: 'EXAM',
  RETURN: 'RETURN',
  DELIVERY: 'DELIVERY',
  ADJUSTMENT: 'ADJUSTMENT',
  FRAME_TRY_ON: 'FRAME_TRY_ON',
  TASK: 'TASK',
  REMINDER: 'REMINDER',
} as const;

export type AppointmentType =
  (typeof APPOINTMENT_TYPE)[keyof typeof APPOINTMENT_TYPE];

export interface ScheduleProfessional {
  id: string;
  name: string;
  origin: AppointmentOrigin;
  specialty?: string | null;
  registration?: string | null;
  phone?: string | null;
  email?: string | null;
  clinicName?: string | null;
  address?: string | null;
}

export interface ScheduleConsultant {
  id: string;
  name: string;
  role: string;
}

export interface ScheduleLocation {
  id: string;
  name: string;
  kind: string;
}

export interface ScheduleAppointment {
  id: string;
  customerId: string;
  professionalId?: string | null;
  locationId?: string | null;
  title: string;
  date: string;
  endDate?: string | null;
  durationMinutes: number;
  type: AppointmentType | string;
  origin: AppointmentOrigin;
  status: AppointmentStatus | string;
  consultantId?: string | null;
  consultantName?: string | null;
  notes?: string | null;
  reminderMinutes: number;
  resultNotes?: string | null;
  prescriptionReceived: boolean;
  requiresConsultantReassignment?: boolean;
  customer: Customer;
  professional?: ScheduleProfessional | null;
  location?: ScheduleLocation | null;
  consultant?: ScheduleConsultant | null;
}

export interface ScheduleAppointmentPayload {
  customerId: string;
  professionalId?: string;
  locationId?: string;
  title: string;
  date: string;
  durationMinutes: number;
  type: AppointmentType;
  origin: AppointmentOrigin;
  status?: AppointmentStatus;
  consultantId?: string;
  consultantName?: string;
  notes?: string;
  reminderMinutes: number;
}

export const ORIGIN_LABELS: Record<AppointmentOrigin, string> = {
  INTERNAL: 'Médico interno',
  EXTERNAL: 'Médico externo',
};

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  REQUESTED: 'Solicitado',
  AWAITING_CONFIRMATION: 'Aguardando confirmação',
  CONFIRMED: 'Confirmado',
  REALIZED: 'Realizado',
  PRESCRIPTION_PENDING: 'Receita pendente',
  COMPLETED: 'Concluído',
  NO_SHOW: 'Faltou',
  CANCELLED: 'Cancelado',
};

export const TYPE_LABELS: Record<AppointmentType, string> = {
  INTERNAL_CONSULTATION: 'Consulta interna',
  EXTERNAL_CONSULTATION: 'Consulta externa',
  EXAM: 'Exame',
  RETURN: 'Retorno',
  DELIVERY: 'Entrega',
  ADJUSTMENT: 'Ajuste',
  FRAME_TRY_ON: 'Prova de armação',
  TASK: 'Tarefa',
  REMINDER: 'Lembrete',
};

export const TYPE_COLORS: Record<AppointmentType, string> = {
  INTERNAL_CONSULTATION: 'bg-brandPrimary',
  EXTERNAL_CONSULTATION: 'bg-info',
  EXAM: 'bg-warning',
  RETURN: 'bg-success',
  DELIVERY: 'bg-brandSecondary',
  ADJUSTMENT: 'bg-danger',
  FRAME_TRY_ON: 'bg-violet-500',
  TASK: 'bg-slate-500',
  REMINDER: 'bg-sky-500',
};

export function appointmentLabel(
  value: string,
  labels: Record<string, string>,
) {
  return labels[value] || value.replaceAll('_', ' ').toLowerCase();
}

export function toLocalDateTimeInput(value: Date) {
  const timezoneOffset = value.getTimezoneOffset() * 60_000;
  return new Date(value.getTime() - timezoneOffset).toISOString().slice(0, 16);
}
