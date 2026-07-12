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

export interface AppointmentInput {
  customerId: string;
  professionalId?: string | undefined;
  locationId?: string | undefined;
  title: string;
  date: Date;
  endDate: Date;
  durationMinutes: number;
  type: string;
  origin: AppointmentOrigin;
  status: AppointmentStatus;
  consultantId?: string | undefined;
  consultantName?: string | undefined;
  notes?: string | undefined;
  reminderMinutes: number;
  overbookAuthorized: boolean;
  overbookAuthorizedBy?: string | undefined;
  legacy: boolean;
}

export class ScheduleDomainError extends Error {
  readonly code: string;
  readonly statusCode: number;
  readonly details: Record<string, unknown> | undefined;

  constructor(
    code: string,
    message: string,
    statusCode = 400,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}
