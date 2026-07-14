import { apiPath } from './apiBase';
import { apiFetch } from './apiClient';

const CAMPAIGN_API = apiPath('/api/campaigns');

export interface Campaign {
  id: string;
  name: string;
  description: string | null;
  multiplier: number;
  affectsCommissions: boolean;
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
  targetCategory: string | null;
  targetBrand: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ErrorPayload { message?: unknown; }

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await apiFetch(`${CAMPAIGN_API}${path}`, { ...init, headers: { 'Content-Type': 'application/json', ...init.headers } });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) { const candidate = payload as ErrorPayload; const message = typeof payload === 'object' && payload !== null && typeof candidate.message === 'string' ? candidate.message : 'Não foi possível concluir esta ação.'; throw new Error(message); }
  return payload as T;
}

export async function listCampaigns(): Promise<Campaign[]> { return request<Campaign[]>(''); }
export async function createCampaign(data: { name: string; description?: string; multiplier?: number; affectsCommissions?: boolean; startsAt?: string; endsAt?: string; targetCategory?: string; targetBrand?: string }): Promise<Campaign> { return request<Campaign>('', { method: 'POST', body: JSON.stringify(data) }); }
export async function updateCampaign(id: string, data: Partial<{ name: string; description: string | null; multiplier: number; affectsCommissions: boolean; active: boolean; startsAt: string | null; endsAt: string | null; targetCategory: string | null; targetBrand: string | null }>): Promise<Campaign> { return request<Campaign>(`/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) }); }
export async function deleteCampaign(id: string): Promise<void> { await request<void>(`/${encodeURIComponent(id)}`, { method: 'DELETE' }); }
