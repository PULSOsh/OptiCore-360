import type { Prisma } from '@prisma/client';

import { prisma } from '../prisma';
import { createTimelineEvent } from '../timeline/timeline.service';
import {
  APPOINTMENT_ORIGIN,
  APPOINTMENT_STATUS,
  ScheduleDomainError,
  type AppointmentInput,
  type AppointmentStatus,
} from './schedule.types';

const appointmentInclude = {
  customer: true,
  professional: true,
  location: true,
  consultant: true,
};

const terminalStatuses = [
  APPOINTMENT_STATUS.COMPLETED,
  APPOINTMENT_STATUS.NO_SHOW,
  APPOINTMENT_STATUS.CANCELLED,
];

function isTerminalStatus(status: AppointmentStatus) {
  return status === APPOINTMENT_STATUS.COMPLETED || status === APPOINTMENT_STATUS.NO_SHOW || status === APPOINTMENT_STATUS.CANCELLED;
}

const statusAliases: Record<string, AppointmentStatus> = {
  confirmado: APPOINTMENT_STATUS.CONFIRMED,
  cancelado: APPOINTMENT_STATUS.CANCELLED,
  concluido: APPOINTMENT_STATUS.COMPLETED,
  realizado: APPOINTMENT_STATUS.REALIZED,
};

export const appointmentStatusLabels: Record<AppointmentStatus, string> = {
  REQUESTED: 'Solicitado',
  AWAITING_CONFIRMATION: 'Aguardando confirmação',
  CONFIRMED: 'Confirmado',
  REALIZED: 'Realizado',
  PRESCRIPTION_PENDING: 'Receita pendente',
  COMPLETED: 'Concluído',
  NO_SHOW: 'Faltou',
  CANCELLED: 'Cancelado',
};

function allowedTransitions(
  origin: string,
  status: AppointmentStatus,
): AppointmentStatus[] {
  if (origin === APPOINTMENT_ORIGIN.INTERNAL) {
    const internal: Record<AppointmentStatus, AppointmentStatus[]> = {
      REQUESTED: [APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.CANCELLED],
      AWAITING_CONFIRMATION: [],
      CONFIRMED: [
        APPOINTMENT_STATUS.REALIZED,
        APPOINTMENT_STATUS.NO_SHOW,
        APPOINTMENT_STATUS.CANCELLED,
      ],
      REALIZED: [APPOINTMENT_STATUS.COMPLETED],
      PRESCRIPTION_PENDING: [],
      COMPLETED: [],
      NO_SHOW: [],
      CANCELLED: [],
    };
    return internal[status];
  }

  const external: Record<AppointmentStatus, AppointmentStatus[]> = {
    REQUESTED: [APPOINTMENT_STATUS.AWAITING_CONFIRMATION],
    AWAITING_CONFIRMATION: [
      APPOINTMENT_STATUS.CONFIRMED,
      APPOINTMENT_STATUS.CANCELLED,
    ],
    CONFIRMED: [
      APPOINTMENT_STATUS.REALIZED,
      APPOINTMENT_STATUS.NO_SHOW,
      APPOINTMENT_STATUS.CANCELLED,
    ],
    REALIZED: [APPOINTMENT_STATUS.PRESCRIPTION_PENDING],
    PRESCRIPTION_PENDING: [APPOINTMENT_STATUS.COMPLETED],
    COMPLETED: [],
    NO_SHOW: [],
    CANCELLED: [],
  };
  return external[status];
}

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function canonicalAppointmentStatus(value: string): AppointmentStatus {
  if (Object.values(APPOINTMENT_STATUS).includes(value as AppointmentStatus)) {
    return value as AppointmentStatus;
  }
  return statusAliases[normalize(value)] || APPOINTMENT_STATUS.REQUESTED;
}

function appointmentEnd(appointment: {
  date: Date;
  endDate: Date | null;
  durationMinutes: number;
}) {
  return (
    appointment.endDate ||
    new Date(appointment.date.getTime() + appointment.durationMinutes * 60_000)
  );
}

export async function assertNoInternalConflict(
  transaction: Prisma.TransactionClient,
  input: AppointmentInput,
  excludeId?: string,
) {
  if (
    input.origin !== APPOINTMENT_ORIGIN.INTERNAL ||
    input.legacy ||
    (!input.professionalId && !input.locationId)
  ) {
    return;
  }

  const resources: Prisma.AppointmentWhereInput[] = [];
  if (input.professionalId) resources.push({ professionalId: input.professionalId });
  if (input.locationId) resources.push({ locationId: input.locationId });

  const candidates = await transaction.appointment.findMany({
    where: {
      ...(excludeId ? { id: { not: excludeId } } : {}),
      date: { lt: input.endDate },
      status: { notIn: terminalStatuses },
      OR: resources,
    },
    include: { professional: true, location: true },
  });

  const conflict = candidates.find(
    (appointment) => appointment.date < input.endDate && appointmentEnd(appointment) > input.date,
  );

  if (conflict) {
    throw new ScheduleDomainError(
      'SCHEDULE_CONFLICT',
      'Este horário já está ocupado na agenda interna.',
      409,
      {
        appointmentId: conflict.id,
        professionalName: conflict.professional?.name,
        locationName: conflict.location?.name,
        startsAt: conflict.date.toISOString(),
        endsAt: appointmentEnd(conflict).toISOString(),
      },
    );
  }
}

async function resolveConsultant(
  transaction: Prisma.TransactionClient,
  input: AppointmentInput,
) {
  if (!input.consultantId) {
    if (input.legacy) return null;
    throw new ScheduleDomainError(
      'CONSULTANT_REQUIRED',
      'Selecione um consultor responsável cadastrado no sistema.',
      400,
    );
  }

  const consultant = await transaction.systemUser.findUnique({
    where: { id: input.consultantId },
  });
  if (!consultant) {
    throw new ScheduleDomainError(
      'CONSULTANT_INVALID',
      'O consultor selecionado não está disponível no sistema.',
      422,
    );
  }
  ensureFutureConsultantAssignment(input, consultant.active);
  return consultant;
}

export function ensureFutureConsultantAssignment(
  input: Pick<AppointmentInput, 'date'>,
  consultantActive: boolean,
  now = new Date(),
) {
  if (!consultantActive && input.date >= now) {
    throw new ScheduleDomainError(
      'CONSULTANT_REASSIGNMENT_REQUIRED',
      'Este consultor está desativado. Reatribua os compromissos futuros antes de salvar.',
      422,
    );
  }
}
function appointmentData(input: AppointmentInput, consultantName?: string) {
  return {
    customerId: input.customerId,
    professionalId: input.professionalId ?? null,
    locationId: input.locationId ?? null,
    title: input.title,
    date: input.date,
    endDate: input.endDate,
    durationMinutes: input.durationMinutes,
    type: input.type,
    origin: input.origin,
    status: input.status,
    consultantId: input.consultantId ?? null,
    consultantName: consultantName ?? input.consultantName ?? null,
    notes: input.notes ?? null,
    reminderMinutes: input.reminderMinutes,
    overbookAuthorized: input.overbookAuthorized,
    overbookAuthorizedBy: input.overbookAuthorizedBy ?? null,
    confirmedAt:
      input.status === APPOINTMENT_STATUS.CONFIRMED ? new Date() : null,
  };
}

export interface AppointmentFilters {
  from?: string | undefined;
  to?: string | undefined;
  professionalId?: string | undefined;
  consultantId?: string | undefined;
  origin?: string | undefined;
  type?: string | undefined;
  status?: string | undefined;
}

export function buildAppointmentWhere(filters: AppointmentFilters): Prisma.AppointmentWhereInput {
  const dateFilter = {
    ...(filters.from ? { gte: new Date(filters.from) } : {}),
    ...(filters.to ? { lt: new Date(filters.to) } : {}),
  };

  return {
    ...(Object.keys(dateFilter).length ? { date: dateFilter } : {}),
    ...(filters.professionalId ? { professionalId: filters.professionalId } : {}),
    ...(filters.consultantId ? { consultantId: filters.consultantId } : {}),
    ...(filters.origin ? { origin: filters.origin } : {}),
    ...(filters.type ? { type: filters.type } : {}),
    ...(filters.status ? { status: filters.status } : {}),
  };
}

export async function listAppointments(filters: AppointmentFilters) {
  const now = new Date();
  const appointments = await prisma.appointment.findMany({
    where: buildAppointmentWhere(filters),
    include: appointmentInclude,
    orderBy: { date: 'asc' },
  });
  return appointments.map((appointment) => ({
    ...appointment,
    requiresConsultantReassignment:
      appointment.date >= now && appointment.consultant !== null && !appointment.consultant.active,
  }));
}

export async function getAppointment(id: string) {
  const appointment = await prisma.appointment.findUnique({
    where: { id },
    include: appointmentInclude,
  });
  if (!appointment) {
    throw new ScheduleDomainError('NOT_FOUND', 'Compromisso não encontrado.', 404);
  }
  return appointment;
}

export async function createAppointment(input: AppointmentInput) {
  return prisma.$transaction(async (transaction) => {
    const consultant = await resolveConsultant(transaction, input);
    await assertNoInternalConflict(transaction, input);
    const appointment = await transaction.appointment.create({
      data: appointmentData(input, consultant?.name),
      include: appointmentInclude,
    });
    await createTimelineEvent(transaction, {
      customerId: appointment.customerId,
      type: 'appointment',
      title: appointment.title,
      summary:
        (appointment.origin === APPOINTMENT_ORIGIN.INTERNAL ? 'Agenda interna' : 'Agenda externa') +
        ' com ' +
        (appointment.professional?.name || 'profissional não informado') +
        '.',
      status: appointmentStatusLabels[canonicalAppointmentStatus(appointment.status)],
      responsibleName: appointment.consultant?.name || appointment.consultantName || 'Não informado',
      sourceType: 'Appointment',
      sourceId: appointment.id,
      occurredAt: appointment.date,
    });
    return appointment;
  });
}

export async function updateAppointment(id: string, input: AppointmentInput) {
  return prisma.$transaction(async (transaction) => {
    const existing = await transaction.appointment.findUnique({ where: { id } });
    if (!existing) {
      throw new ScheduleDomainError('NOT_FOUND', 'Compromisso não encontrado.', 404);
    }
    if (isTerminalStatus(canonicalAppointmentStatus(existing.status))) {
      throw new ScheduleDomainError(
        'INVALID_STATE',
        'Compromissos encerrados não podem ser reagendados.',
        409,
      );
    }

    const consultant = await resolveConsultant(transaction, input);
    await assertNoInternalConflict(transaction, input, id);
    const appointment = await transaction.appointment.update({
      where: { id },
      data: {
        ...appointmentData(input, consultant?.name),
        status: canonicalAppointmentStatus(existing.status),
        confirmedAt: existing.confirmedAt,
      },
      include: appointmentInclude,
    });

    await createTimelineEvent(transaction, {
      customerId: appointment.customerId,
      type: 'appointment_rescheduled',
      title: 'Compromisso reagendado',
      summary:
        'Nova data: ' +
        appointment.date.toLocaleString('pt-BR', {
          dateStyle: 'short',
          timeStyle: 'short',
        }) +
        '.',
      status: appointmentStatusLabels[canonicalAppointmentStatus(appointment.status)],
      responsibleName: appointment.consultant?.name || appointment.consultantName || 'Não informado',
      sourceType: 'Appointment',
      sourceId: appointment.id,
      occurredAt: new Date(),
    });
    return appointment;
  });
}

export async function changeAppointmentStatus(
  id: string,
  requestedStatus: string,
  resultNotes?: string,
  prescriptionReceived?: boolean,
) {
  const target = canonicalAppointmentStatus(requestedStatus);
  return prisma.$transaction(async (transaction) => {
    const existing = await transaction.appointment.findUnique({ where: { id } });
    if (!existing) {
      throw new ScheduleDomainError('NOT_FOUND', 'Compromisso não encontrado.', 404);
    }
    const current = canonicalAppointmentStatus(existing.status);
    if (!allowedTransitions(existing.origin, current).includes(target)) {
      throw new ScheduleDomainError(
        'INVALID_TRANSITION',
        'Não é possível alterar de ' +
          appointmentStatusLabels[current] +
          ' para ' +
          appointmentStatusLabels[target] +
          '.',
        409,
      );
    }

    if (
      existing.origin === APPOINTMENT_ORIGIN.EXTERNAL &&
      current === APPOINTMENT_STATUS.PRESCRIPTION_PENDING &&
      target === APPOINTMENT_STATUS.COMPLETED &&
      prescriptionReceived !== true
    ) {
      throw new ScheduleDomainError(
        'PRESCRIPTION_REQUIRED',
        'Confirme o recebimento da receita antes de concluir a consulta externa.',
        409,
      );
    }

    const now = new Date();
    const appointment = await transaction.appointment.update({
      where: { id },
      data: {
        status: target,
        resultNotes: resultNotes ?? existing.resultNotes,
        prescriptionReceived:
          prescriptionReceived ?? existing.prescriptionReceived,
        confirmedAt:
          target === APPOINTMENT_STATUS.CONFIRMED ? now : existing.confirmedAt,
        completedAt:
          target === APPOINTMENT_STATUS.COMPLETED ? now : existing.completedAt,
        cancelledAt:
          target === APPOINTMENT_STATUS.CANCELLED ? now : existing.cancelledAt,
      },
      include: appointmentInclude,
    });

    await createTimelineEvent(transaction, {
      customerId: appointment.customerId,
      type: 'appointment_status',
      title: appointment.title,
      summary: 'Situação alterada para ' + appointmentStatusLabels[target] + '.',
      status: appointmentStatusLabels[target],
      responsibleName: appointment.consultant?.name || appointment.consultantName || 'Não informado',
      sourceType: 'Appointment',
      sourceId: appointment.id,
      occurredAt: now,
    });
    return appointment;
  });
}

export function listProfessionals() {
  return prisma.scheduleProfessional.findMany({
    where: { active: true },
    orderBy: [{ origin: 'asc' }, { name: 'asc' }],
  });
}

export function createProfessional(input: {
  name: string;
  origin: string;
  specialty?: string;
  registration?: string;
  phone?: string;
  email?: string;
  clinicName?: string;
  address?: string;
}) {
  if (!input.name || !Object.values(APPOINTMENT_ORIGIN).includes(input.origin as never)) {
    throw new ScheduleDomainError(
      'VALIDATION_ERROR',
      'Informe nome e origem do profissional.',
    );
  }
  return prisma.scheduleProfessional.create({
    data: {
      name: input.name,
      origin: input.origin,
      specialty: input.specialty || null,
      registration: input.registration || null,
      phone: input.phone || null,
      email: input.email || null,
      clinicName: input.clinicName || null,
      address: input.address || null,
    },
  });
}

export function listLocations() {
  return prisma.scheduleLocation.findMany({
    where: { active: true },
    orderBy: { name: 'asc' },
  });
}

export function createLocation(input: { name: string; kind?: string }) {
  if (!input.name) {
    throw new ScheduleDomainError('VALIDATION_ERROR', 'Informe o nome do local.');
  }
  return prisma.scheduleLocation.create({
    data: { name: input.name, kind: input.kind || 'ROOM' },
  });
}

async function ensureDefaultConsultant() {
  const total = await prisma.systemUser.count();
  if (total === 0) {
    await prisma.systemUser.create({
      data: { name: 'Sofia Consultora', role: 'CONSULTANT' },
    });
  }
}

export async function listConsultants() {
  await ensureDefaultConsultant();
  return prisma.systemUser.findMany({
    where: { active: true },
    orderBy: { name: 'asc' },
  });
}

export async function updateProfessional(id: string, input: {
  name?: string;
  origin?: string;
  specialty?: string;
  registration?: string;
  phone?: string;
  email?: string;
  clinicName?: string;
  address?: string;
  active?: boolean;
}) {
  const data: any = { ...input };
  for (const k of Object.keys(data)) if (data[k] === undefined) delete data[k];
  return prisma.scheduleProfessional.update({ where: { id }, data });
}

export async function deleteProfessional(id: string) {
  return prisma.scheduleProfessional.delete({ where: { id } });
}
