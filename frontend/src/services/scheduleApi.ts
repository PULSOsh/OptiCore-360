import type { Customer } from '../types';
import type {
  AppointmentStatus,
  ScheduleAppointment,
  ScheduleAppointmentPayload,
  ScheduleConsultant,
  ScheduleLocation,
  ScheduleProfessional,
} from '../calendar/schedule.constants';
import { apiPath } from './apiBase';
import { apiFetch } from './apiClient';

const API_BASE = apiPath('/api');

export class ScheduleApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(message: string, code: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await apiFetch(API_BASE + path, init);
  const payload = (await response.json()) as unknown;
  if (!response.ok) {
    const error = payload as { code?: string; message?: string };
    throw new ScheduleApiError(
      error.message || 'Não foi possível concluir a operação.',
      error.code || 'REQUEST_FAILED',
      response.status,
    );
  }
  return payload as T;
}

const jsonHeaders = { 'Content-Type': 'application/json' };

export interface ListAppointmentsParams {
  consultantId?: string;
  from?: string;
  to?: string;
}

export function listAppointments(params: ListAppointmentsParams = {}) {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, value]) => Boolean(value)),
  );
  return request<ScheduleAppointment[]>('/appointments?' + query.toString());
}

export function createAppointment(payload: ScheduleAppointmentPayload) {
  return request<ScheduleAppointment>('/appointments', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify(payload),
  });
}

export function updateAppointment(id: string, payload: ScheduleAppointmentPayload) {
  return request<ScheduleAppointment>('/appointments/' + id, {
    method: 'PATCH',
    headers: jsonHeaders,
    body: JSON.stringify(payload),
  });
}

export function updateAppointmentStatus(
  id: string,
  status: AppointmentStatus,
  resultNotes?: string,
  prescriptionReceived?: boolean,
) {
  return request<ScheduleAppointment>('/appointments/' + id + '/status', {
    method: 'PUT',
    headers: jsonHeaders,
    body: JSON.stringify({ status, resultNotes, prescriptionReceived }),
  });
}

export function listConsultants() {
  return request<ScheduleConsultant[]>('/schedule/consultants');
}

export function listProfessionals() {
  return request<ScheduleProfessional[]>('/schedule/professionals');
}

export function listLocations() {
  return request<ScheduleLocation[]>('/schedule/locations');
}

export function listScheduleCustomers() {
  return request<Customer[]>('/customers');
}
