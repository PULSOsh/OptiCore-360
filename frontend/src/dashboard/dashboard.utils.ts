import {
  APPOINTMENT_STATUS,
  APPOINTMENT_TYPE,
  type ScheduleAppointment,
} from '../calendar/schedule.constants';

export const TERMINAL_APPOINTMENT_STATUS = {
  COMPLETED: APPOINTMENT_STATUS.COMPLETED,
  CANCELLED: APPOINTMENT_STATUS.CANCELLED,
  NO_SHOW: APPOINTMENT_STATUS.NO_SHOW,
} as const;

export type TerminalAppointmentStatus =
  (typeof TERMINAL_APPOINTMENT_STATUS)[keyof typeof TERMINAL_APPOINTMENT_STATUS];

const TERMINAL_STATUSES = new Set<string>(Object.values(TERMINAL_APPOINTMENT_STATUS));

function appointmentStartsAt(appointment: ScheduleAppointment): number | null {
  const timestamp = Date.parse(appointment.date);

  return Number.isNaN(timestamp) ? null : timestamp;
}

function compareAppointmentsByDate(left: ScheduleAppointment, right: ScheduleAppointment): number {
  const leftDate = appointmentStartsAt(left);
  const rightDate = appointmentStartsAt(right);

  if (leftDate === null) return 1;
  if (rightDate === null) return -1;

  return leftDate - rightDate;
}

export function isTerminalAppointmentStatus(status: string): status is TerminalAppointmentStatus {
  return TERMINAL_STATUSES.has(status);
}

export function selectNextAppointment(
  appointments: ScheduleAppointment[],
  now: Date = new Date(),
): ScheduleAppointment | null {
  const nowTimestamp = now.getTime();

  return appointments
    .filter((appointment) => {
      const startsAt = appointmentStartsAt(appointment);

      return startsAt !== null
        && startsAt > nowTimestamp
        && appointment.type !== APPOINTMENT_TYPE.TASK
        && !isTerminalAppointmentStatus(appointment.status);
    })
    .sort(compareAppointmentsByDate)[0] ?? null;
}

export function selectOpenTasks(appointments: ScheduleAppointment[]): ScheduleAppointment[] {
  return appointments
    .filter((appointment) => appointment.type === APPOINTMENT_TYPE.TASK)
    .filter((appointment) => !isTerminalAppointmentStatus(appointment.status))
    .filter((appointment) => appointmentStartsAt(appointment) !== null)
    .sort(compareAppointmentsByDate)
    .slice(0, 3);
}
