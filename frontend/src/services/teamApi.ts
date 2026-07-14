import { requestPasswordReset } from '../auth/authApi';
import { apiPath } from './apiBase';
import { apiFetch } from './apiClient';

const TEAM_API = apiPath('/api/team');

export interface AccessProfile { active: boolean; discountLimitBasisPoints: number | null; id: string; name: string; }
export interface SalesGoal { id: string; referenceMonth: string; scope: string; sellerId: string | null; targetCents: number; }
export interface TeamMember { active: boolean; commissionRateBasisPoints: number; discountLimitBasisPoints: number | null; emailNormalized: string | null; id: string; name: string; profileId: string | null; role: string; permissions: string[]; generatedPassword?: string; }
export interface TeamMemberInput { commissionRateBasisPoints: number; discountLimitBasisPoints: number | null; email: string; name: string; profileId: string | null; role: string; permissions: string[]; initialPassword?: string; }
interface ErrorPayload { message?: unknown; }

function isTeamMember(value: unknown): value is TeamMember { if (typeof value !== 'object' || value === null) return false; const candidate = value as Record<string, unknown>; return typeof candidate.id === 'string' && typeof candidate.name === 'string' && typeof candidate.active === 'boolean' && typeof candidate.commissionRateBasisPoints === 'number' && (typeof candidate.discountLimitBasisPoints === 'number' || candidate.discountLimitBasisPoints === null) && (typeof candidate.emailNormalized === 'string' || candidate.emailNormalized === null) && (typeof candidate.profileId === 'string' || candidate.profileId === null) && typeof candidate.role === 'string' && Array.isArray(candidate.permissions); }

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await apiFetch(`${TEAM_API}${path}`, { ...init, headers: { 'Content-Type': 'application/json', ...init.headers } });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) { const candidate = payload as ErrorPayload; const message = typeof payload === 'object' && payload !== null && typeof candidate.message === 'string' ? candidate.message : 'Não foi possível concluir esta ação.'; throw new Error(message); }
  return payload as T;
}

export async function listMembers(): Promise<TeamMember[]> { const payload = await request<unknown>('/users'); if (!Array.isArray(payload) || !payload.every(isTeamMember)) throw new Error('Resposta de equipe inválida.'); return payload; }
export async function getMember(memberId: string): Promise<TeamMember> { const payload = await request<unknown>(`/users/${encodeURIComponent(memberId)}`); if (!isTeamMember(payload)) throw new Error('Resposta de equipe inválida.'); return payload; }
export async function listProfiles(): Promise<AccessProfile[]> { return request<AccessProfile[]>('/profiles'); }
export async function listGoals(): Promise<SalesGoal[]> { return request<SalesGoal[]>('/goals'); }
export async function createGoal(input: { referenceMonth: string; scope: string; sellerId: string | null; targetCents: number }): Promise<SalesGoal> { return request<SalesGoal>('/goals', { body: JSON.stringify(input), method: 'POST' }); }
export async function createMember(input: TeamMemberInput): Promise<TeamMember> { const member = await request<unknown>('/users', { body: JSON.stringify(input), method: 'POST' }); if (!isTeamMember(member)) throw new Error('Resposta de equipe inválida.'); return member as TeamMember; }
export async function updateMember(memberId: string, input: TeamMemberInput): Promise<TeamMember> { const member = await request<unknown>(`/users/${encodeURIComponent(memberId)}`, { body: JSON.stringify(input), method: 'PATCH' }); if (!isTeamMember(member)) throw new Error('Resposta de equipe inválida.'); return member; }
export async function deactivateMember(memberId: string): Promise<TeamMember> { const member = await request<unknown>(`/users/${encodeURIComponent(memberId)}`, { body: JSON.stringify({ active: false }), method: 'PATCH' }); if (!isTeamMember(member)) throw new Error('Resposta de equipe inválida.'); return member; }
export async function requestMemberPasswordReset(email: string): Promise<string> { return requestPasswordReset(email); }
export async function deleteMember(memberId: string): Promise<void> { await request<void>(`/users/${encodeURIComponent(memberId)}`, { method: 'DELETE' }); }
