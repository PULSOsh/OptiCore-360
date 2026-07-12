import {
  APPOINTMENT_ORIGIN,
  APPOINTMENT_STATUS,
  ScheduleDomainError,
  type AppointmentInput,
  type AppointmentOrigin,
  type AppointmentStatus,
} from './schedule.types';

const origins = new Set<string>(Object.values(APPOINTMENT_ORIGIN));
const statuses = new Set<string>(Object.values(APPOINTMENT_STATUS));

function optionalText(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function parseDate(value: unknown, field: string) {
  const parsed = new Date(typeof value === 'string' ? value : '');
  if (Number.isNaN(parsed.getTime())) {
    throw new ScheduleDomainError('VALIDATION_ERROR', 'Revise a data e o horário.', 400, {
      field,
    });
  }
  return parsed;
}

function positiveInteger(value: unknown, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function normalizedLegacyStatus(value: string) {
  const normalized = value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  if (normalized === 'confirmado') return APPOINTMENT_STATUS.CONFIRMED;
  if (normalized === 'cancelado') return APPOINTMENT_STATUS.CANCELLED;
  if (normalized === 'concluido' || normalized === 'realizado') {
    return APPOINTMENT_STATUS.COMPLETED;
  }
  return APPOINTMENT_STATUS.REQUESTED;
}

export function parseAppointmentInput(body: unknown): AppointmentInput {
  if (!body || typeof body !== 'object') {
    throw new ScheduleDomainError('VALIDATION_ERROR', 'Informe os dados do compromisso.');
  }

  const payload = body as Record<string, unknown>;
  const legacy = payload.origin === undefined && payload.professionalId === undefined;
  const customerId = optionalText(payload.customerId);
  const title = optionalText(payload.title);
  const type = optionalText(payload.type);
  if (!customerId || !title || !type) {
    throw new ScheduleDomainError(
      'VALIDATION_ERROR',
      'Cliente, título e tipo são obrigatórios.',
    );
  }

  const originText =
    typeof payload.origin === 'string' ? payload.origin : APPOINTMENT_ORIGIN.INTERNAL;
  if (!origins.has(originText)) {
    throw new ScheduleDomainError('VALIDATION_ERROR', 'A origem do compromisso é inválida.');
  }
  const origin = originText as AppointmentOrigin;
  const professionalId = optionalText(payload.professionalId);
  if (!legacy && !professionalId) {
    throw new ScheduleDomainError(
      'VALIDATION_ERROR',
      'Selecione o profissional responsável.',
    );
  }

  const date = parseDate(payload.date, 'date');
  const durationMinutes = positiveInteger(payload.durationMinutes, 30);
  if (durationMinutes > 480) {
    throw new ScheduleDomainError(
      'VALIDATION_ERROR',
      'A duração máxima permitida é de oito horas.',
    );
  }
  const endDate = payload.endDate
    ? parseDate(payload.endDate, 'endDate')
    : new Date(date.getTime() + durationMinutes * 60_000);
  if (endDate <= date) {
    throw new ScheduleDomainError(
      'VALIDATION_ERROR',
      'O horário final deve ser posterior ao início.',
    );
  }

  const requestedStatus = optionalText(payload.status);
  const status = requestedStatus
    ? statuses.has(requestedStatus)
      ? (requestedStatus as AppointmentStatus)
      : normalizedLegacyStatus(requestedStatus)
    : origin === APPOINTMENT_ORIGIN.EXTERNAL
      ? APPOINTMENT_STATUS.AWAITING_CONFIRMATION
      : APPOINTMENT_STATUS.CONFIRMED;

  return {
    customerId,
    professionalId,
    locationId: optionalText(payload.locationId),
    title,
    date,
    endDate,
    durationMinutes,
    type,
    origin,
    status,
    consultantId: optionalText(payload.consultantId),
    consultantName: optionalText(payload.consultantName),
    notes: optionalText(payload.notes),
    reminderMinutes: positiveInteger(payload.reminderMinutes, 1440),
    overbookAuthorized: payload.overbookAuthorized === true,
    overbookAuthorizedBy: optionalText(payload.overbookAuthorizedBy),
    legacy,
  };
}
