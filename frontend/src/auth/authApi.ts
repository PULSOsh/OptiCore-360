import { apiPath } from '../services/apiBase';


export interface AuthUser {
  id: string;
  mustChangePassword: boolean;
  name: string;
  role: string;
  permissions: string[];
}

let csrfToken: string | null = null;


function isAuthUser(value: unknown): value is AuthUser {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.id === 'string'
    && typeof candidate.name === 'string'
    && typeof candidate.mustChangePassword === 'boolean'
    && typeof candidate.role === 'string'
    && Array.isArray(candidate.permissions);
}

async function readPayload(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type');
  if (contentType?.includes('application/json') !== true) return null;
  return response.json() as Promise<unknown>;
}

function messageFrom(payload: unknown, fallback: string): string {
  if (typeof payload === 'object' && payload !== null && 'message' in payload && typeof payload.message === 'string') return payload.message;
  return fallback;
}

async function request(path: string, init: RequestInit = {}): Promise<unknown> {
  const response = await fetch(apiPath(`/api/auth${path}`), {
    ...init,
    credentials: 'include',
    headers: { Accept: 'application/json', ...init.headers },
  });
  const payload = await readPayload(response);
  if (!response.ok) throw new Error(messageFrom(payload, 'Não foi possível concluir a autenticação.'));
  return payload;
}

export async function login(email: string, password: string): Promise<AuthUser> {
  const payload = await request('/login', {
    body: JSON.stringify({ email, password }),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
  });
  if (typeof payload !== 'object' || payload === null || !('user' in payload) || !isAuthUser(payload.user)) {
    throw new Error('Resposta de autenticação inválida.');
  }
  const responsePayload = payload as Record<string, unknown>;
  csrfToken = typeof responsePayload.csrfToken === 'string' ? responsePayload.csrfToken : null;
  return payload.user;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const response = await fetch(apiPath('/api/auth/me'), { credentials: 'include', headers: { Accept: 'application/json' } });
  if (response.status === 401) return null;
  const payload = await readPayload(response);
  if (!response.ok) throw new Error(messageFrom(payload, 'Não foi possível restaurar a sessão.'));
  if (typeof payload !== 'object' || payload === null || !('user' in payload) || !isAuthUser(payload.user)) {
    throw new Error('Resposta de sessão inválida.');
  }
  return payload.user;
}

export async function refreshCsrfToken(): Promise<string> {
  const payload = await request('/csrf');
  if (typeof payload !== 'object' || payload === null || !('csrfToken' in payload) || typeof payload.csrfToken !== 'string') {
    throw new Error('Não foi possível preparar a sessão segura.');
  }
  csrfToken = payload.csrfToken;
  return csrfToken;
}

export function getCsrfToken(): string | null {
  return csrfToken;
}

export async function logout(): Promise<void> {
  const token = csrfToken ?? await refreshCsrfToken();
  await request('/logout', { headers: { 'x-csrf-token': token }, method: 'POST' });
  csrfToken = null;
}

export async function changePassword(password: string): Promise<void> {
  const token = csrfToken ?? await refreshCsrfToken();
  await request('/change-password', {
    body: JSON.stringify({ password }),
    headers: { 'Content-Type': 'application/json', 'x-csrf-token': token },
    method: 'POST',
  });
  await refreshCsrfToken();
}

export async function requestPasswordReset(email: string): Promise<string> {
  const payload = await request('/password-reset', {
    body: JSON.stringify({ email }),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
  });
  return messageFrom(payload, 'Se a conta existir, a solicitação será processada pelo canal seguro configurado.');
}
