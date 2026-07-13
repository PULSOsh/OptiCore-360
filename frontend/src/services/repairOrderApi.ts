import { apiPath } from './apiBase';
import { apiFetch } from './apiClient';

const base = apiPath('');
async function request<T>(path: string, init?: RequestInit): Promise<T> { const response = await apiFetch(base + path, { headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) }, ...init }); const body = await response.json().catch(() => ({})); if (!response.ok) throw new Error(body.message || 'Não foi possível concluir a operação.'); return body as T; }
export type OSStatus = 'RECEIVED'|'ANALYSIS'|'AWAITING_APPROVAL'|'IN_PROGRESS'|'READY_FOR_PICKUP'|'DELIVERED'|'CANCELLED';
export type UnifiedOS = { id: string; origin: 'REPAIR'|'SALE'; number: string; customer: { name: string; phone: string }; summary: string; status: string; expectedAt?: string | null; amountCents: number; editable: boolean };
export type RepairPayload = { customerId: string; itemType: string; itemDescription: string; reportedIssue: string; intakeCondition?: string; assignedTo?: string; expectedReadyAt?: string; estimateCents?: number; notes?: string };
export const listOS = (search = '') => request<{items: UnifiedOS[]; metrics: {open:number; awaitingApproval:number; ready:number; overdue:number}}>(`/api/os?search=${encodeURIComponent(search)}`);
export const listCustomers = () => request<Array<{id:string; name:string; phone:string}>>('/api/customers');
export const createRepairOrder = (payload: RepairPayload) => request('/api/repair-orders', { method: 'POST', body: JSON.stringify(payload) });
export const transitionRepairOrder = (id: string, status: OSStatus, reason?: string) => request(`/api/repair-orders/${id}/transition`, { method: 'POST', body: JSON.stringify({ status, reason, actorName: 'Sofia Consultora' }) });
export const approveRepairOrder = (id: string, approvedCents: number, quoteWaived = false) => request(`/api/repair-orders/${id}/approve`, { method: 'POST', body: JSON.stringify({ approvedCents, quoteWaived, actorName: 'Sofia Consultora' }) });
