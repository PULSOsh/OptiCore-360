import assert from 'node:assert/strict';
import test from 'node:test';

import { buildAppointmentWhere, ensureFutureConsultantAssignment } from './schedule.service';
import { APPOINTMENT_ORIGIN, APPOINTMENT_STATUS, ScheduleDomainError, type AppointmentInput } from './schedule.types';

test('agenda filtra por consultor e usa limite final exclusivo', () => {
  const where = buildAppointmentWhere({
    consultantId: 'consultant-1',
    from: '2026-07-15T00:00:00.000Z',
    to: '2026-07-16T00:00:00.000Z',
  });

  assert.deepEqual(where, {
    consultantId: 'consultant-1',
    date: {
      gte: new Date('2026-07-15T00:00:00.000Z'),
      lt: new Date('2026-07-16T00:00:00.000Z'),
    },
  });
});

test('agenda bloqueia atribuição futura a consultor desativado', () => {
  const appointment: AppointmentInput = {
    customerId: 'customer-1',
    title: 'Retorno de armação',
    date: new Date('2026-07-15T12:00:00.000Z'),
    endDate: new Date('2026-07-15T12:30:00.000Z'),
    durationMinutes: 30,
    type: 'TASK',
    origin: APPOINTMENT_ORIGIN.INTERNAL,
    status: APPOINTMENT_STATUS.REQUESTED,
    consultantId: 'inactive-consultant',
    reminderMinutes: 60,
    overbookAuthorized: false,
    legacy: false,
  };

  assert.throws(
    () => ensureFutureConsultantAssignment(appointment, false, new Date('2026-07-14T12:00:00.000Z')),
    (error: unknown) => error instanceof ScheduleDomainError && error.code === 'CONSULTANT_REASSIGNMENT_REQUIRED',
  );
});
