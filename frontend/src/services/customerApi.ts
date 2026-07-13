import type {
  ApiErrorPayload,
  CepLookupResponse,
  CreateCustomerResponse,
  Customer,
} from '../types';
import type { RegistrationDraft } from '../customer/customerForm.types';
import { apiPath } from './apiBase';
import { apiFetch } from './apiClient';

const API_BASE = apiPath('/api');

export class CustomerApiError extends Error {
  readonly payload: ApiErrorPayload;
  readonly status: number;

  constructor(payload: ApiErrorPayload, status: number) {
    super(payload.message);
    this.payload = payload;
    this.status = status;
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await apiFetch(`${API_BASE}${url}`, init);
  const payload: unknown = await response.json();
  if (!response.ok) throw new CustomerApiError(payload as ApiErrorPayload, response.status);
  return payload as T;
}

function optionalNumber(value: string) {
  return value === '' ? undefined : Number(value);
}

export function lookupCep(cep: string, signal: AbortSignal) {
  return request<CepLookupResponse>(`/address/cep/${cep.replace(/\D/g, '')}`, { signal });
}

export function checkPhone(phone: string) {
  return request<{ available: boolean; existingCustomer?: Pick<Customer, 'id' | 'name'> }>(
    `/customers/phone-availability?phone=${encodeURIComponent(phone)}`,
  );
}

export function createCustomer(draft: RegistrationDraft) {
  return request<CreateCustomerResponse>('/customers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      personal: {
        ...draft.personal,
        tags: draft.personal.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
      },
      address: draft.address,
    }),
  });
}

export function saveOpticalProfile(customerId: string, draft: RegistrationDraft, idempotencyKey: string) {
  const prescription = draft.optical.prescription.enabled ? {
    doctor: draft.optical.prescription.doctor,
    validUntil: draft.optical.prescription.validUntil || undefined,
    odSpherical: Number(draft.optical.prescription.odSpherical),
    odCylindrical: Number(draft.optical.prescription.odCylindrical),
    odAxis: Number(draft.optical.prescription.odAxis),
    odAddition: Number(draft.optical.prescription.odAddition),
    oeSpherical: Number(draft.optical.prescription.oeSpherical),
    oeCylindrical: Number(draft.optical.prescription.oeCylindrical),
    oeAxis: Number(draft.optical.prescription.oeAxis),
    oeAddition: Number(draft.optical.prescription.oeAddition),
  } : undefined;
  const measurement = draft.optical.measurement.enabled ? {
    reference: draft.optical.measurement.reference,
    dp: optionalNumber(draft.optical.measurement.dp),
    dnpOd: optionalNumber(draft.optical.measurement.dnpOd),
    dnpOe: optionalNumber(draft.optical.measurement.dnpOe),
    heightOd: optionalNumber(draft.optical.measurement.heightOd),
    heightOe: optionalNumber(draft.optical.measurement.heightOe),
    bridge: optionalNumber(draft.optical.measurement.bridge),
    vertexDistance: optionalNumber(draft.optical.measurement.vertexDistance),
    notes: draft.optical.measurement.notes,
  } : undefined;
  return request(`/customers/${customerId}/optical-profile`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      idempotencyKey,
      profile: {
        currentLens: draft.optical.currentLens,
        preferredLens: draft.optical.preferredLens,
        primaryUse: draft.optical.primaryUse,
        sensitivity: draft.optical.sensitivity,
        adaptation: draft.optical.adaptation,
        notes: draft.optical.notes,
      },
      prescription,
      measurement,
    }),
  });
}

export function deleteCustomer(customerId: string) {
  return request<void>(`/customers/${customerId}`, { method: 'DELETE' });
}

export function updateCustomer(customerId: string, draft: RegistrationDraft) {
  return request<Customer>(`/customers/${customerId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      personal: { ...draft.personal, tags: draft.personal.tags.split(',').map((tag) => tag.trim()).filter(Boolean) },
      address: draft.address,
    }),
  });
}

export function getCustomer(customerId: string) {
  return request<Customer>(`/customers/${customerId}`);
}
