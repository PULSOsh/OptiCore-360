import { describe, expect, test } from 'vitest';

import { APPOINTMENT_STATUS, APPOINTMENT_TYPE, type ScheduleAppointment } from '../calendar/schedule.constants';
import { selectNextAppointment, selectOpenTasks } from './dashboard.utils';

function appointment(overrides: Partial<ScheduleAppointment>): ScheduleAppointment {
  return {
    id: 'appointment-1',
    customerId: 'customer-1',
    title: 'Atendimento',
    date: '2026-07-13T14:00:00.000Z',
    durationMinutes: 30,
    type: APPOINTMENT_TYPE.INTERNAL_CONSULTATION,
    origin: 'INTERNAL',
    status: APPOINTMENT_STATUS.CONFIRMED,
    reminderMinutes: 30,
    prescriptionReceived: false,
    customer: {} as ScheduleAppointment['customer'],
    ...overrides,
  };
}

describe('dashboard routine selection', () => {
  test('seleciona a próxima agenda não terminal e não TASK', () => {
    const now = new Date('2026-07-13T12:00:00.000Z');
    const result = selectNextAppointment([
      appointment({ id: 'past', date: '2026-07-13T11:00:00.000Z' }),
      appointment({ id: 'task', date: '2026-07-13T12:15:00.000Z', type: APPOINTMENT_TYPE.TASK }),
      appointment({ id: 'cancelled', date: '2026-07-13T12:30:00.000Z', status: APPOINTMENT_STATUS.CANCELLED }),
      appointment({ id: 'later', date: '2026-07-13T13:30:00.000Z' }),
      appointment({ id: 'next', date: '2026-07-13T12:45:00.000Z' }),
    ], now);

    expect(result?.id).toBe('next');
  });

  test('retorna no máximo três tarefas abertas ordenadas por data', () => {
    const result = selectOpenTasks([
      appointment({ id: 'fourth', date: '2026-07-13T16:00:00.000Z', type: APPOINTMENT_TYPE.TASK }),
      appointment({ id: 'first', date: '2026-07-13T13:00:00.000Z', type: APPOINTMENT_TYPE.TASK }),
      appointment({ id: 'third', date: '2026-07-13T15:00:00.000Z', type: APPOINTMENT_TYPE.TASK }),
      appointment({ id: 'second', date: '2026-07-13T14:00:00.000Z', type: APPOINTMENT_TYPE.TASK }),
    ]);

    expect(result.map((item) => item.id)).toEqual(['first', 'second', 'third']);
  });

  test('ignora COMPLETED, CANCELLED e NO_SHOW', () => {
    const result = selectOpenTasks([
      appointment({ id: 'completed', type: APPOINTMENT_TYPE.TASK, status: APPOINTMENT_STATUS.COMPLETED }),
      appointment({ id: 'cancelled', type: APPOINTMENT_TYPE.TASK, status: APPOINTMENT_STATUS.CANCELLED }),
      appointment({ id: 'no-show', type: APPOINTMENT_TYPE.TASK, status: APPOINTMENT_STATUS.NO_SHOW }),
      appointment({ id: 'open', type: APPOINTMENT_TYPE.TASK, status: APPOINTMENT_STATUS.CONFIRMED }),
    ]);

    expect(result.map((item) => item.id)).toEqual(['open']);
  });
});
