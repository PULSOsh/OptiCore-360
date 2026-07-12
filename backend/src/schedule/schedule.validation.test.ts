import assert from 'node:assert/strict';
import test from 'node:test';

import { APPOINTMENT_ORIGIN, APPOINTMENT_STATUS } from './schedule.types';
import { parseAppointmentInput } from './schedule.validation';

const legacyPayload = {
  customerId: 'customer-1',
  title: 'Retorno',
  date: '2026-07-15T10:00:00.000Z',
  type: 'Retorno',
};

test('aceita o payload legado de agendamento', () => {
  const appointment = parseAppointmentInput(legacyPayload);
  assert.equal(appointment.legacy, true);
  assert.equal(appointment.origin, APPOINTMENT_ORIGIN.INTERNAL);
  assert.equal(appointment.status, APPOINTMENT_STATUS.CONFIRMED);
  assert.equal(appointment.durationMinutes, 30);
});

test('exige profissional no novo fluxo interno', () => {
  assert.throws(
    () =>
      parseAppointmentInput({
        ...legacyPayload,
        origin: APPOINTMENT_ORIGIN.INTERNAL,
      }),
    /profissional/,
  );
});

test('inicia consulta externa aguardando confirmação', () => {
  const appointment = parseAppointmentInput({
    ...legacyPayload,
    origin: APPOINTMENT_ORIGIN.EXTERNAL,
    professionalId: 'external-1',
    type: 'EXTERNAL_CONSULTATION',
  });
  assert.equal(appointment.status, APPOINTMENT_STATUS.AWAITING_CONFIRMATION);
});
