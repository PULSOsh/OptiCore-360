import type {
  Customer,
  Sale,
  SaleInventoryItem,
  SalePayload,
  SaleStatus,
  PaginatedResult,
} from '../types';
import { apiPath } from './apiBase';
import { apiFetch } from './apiClient';

const API_BASE = apiPath('/api');

export class SalesApiError extends Error {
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
    const error = payload as { code?: string; message?: string; error?: string };
    throw new SalesApiError(
      error.message || error.error || 'Não foi possível concluir a operação.',
      error.code || 'REQUEST_FAILED',
      response.status,
    );
  }
  return payload as T;
}

const jsonHeaders = { 'Content-Type': 'application/json' };

export function listSales(search = '', page = 1, limit = 50) {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (search.trim()) query.append('search', search.trim());
  return request<PaginatedResult<Sale>>('/orders?' + query.toString());
}

export function getSale(id: string) {
  return request<Sale>('/orders/' + id);
}

export function createSale(payload: SalePayload) {
  return request<Sale>('/orders', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify(payload),
  });
}

export function deleteSale(id: string) {
  return request<void>('/orders/' + id, { method: 'DELETE' });
}

export function updateQuote(id: string, payload: SalePayload) {
  return request<Sale>('/orders/' + id, {
    method: 'PUT',
    headers: jsonHeaders,
    body: JSON.stringify(payload),
  });
}

export function confirmQuote(id: string, payload: SalePayload) {
  return request<Sale>('/orders/' + id + '/confirm', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify(payload),
  });
}

export function updateSaleStatus(id: string, status: SaleStatus) {
  return request<Sale>('/orders/' + id + '/status', {
    method: 'PUT',
    headers: jsonHeaders,
    body: JSON.stringify({ status }),
  });
}

export function getSalesCatalog() {
  return request<SaleInventoryItem[]>('/sales/catalog');
}

export function lookupBarcode(barcode: string) {
  return request<SaleInventoryItem>('/inventory/barcode/' + encodeURIComponent(barcode));
}

export function listSalesConsultants() {
  return request<{ id: string; name: string; role: string }[]>('/schedule/consultants');
}

export function listCustomers() {
  return request<Customer[]>('/customers');
}

export function getSalesCustomer(id: string) {
  return request<Customer>('/customers/' + id);
}
