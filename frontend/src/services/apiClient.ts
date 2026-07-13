import { getCsrfToken, refreshCsrfToken } from '../auth/authApi';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function requestMethod(init: RequestInit): string {
  return (init.method ?? 'GET').toUpperCase();
}

function withCredentials(init: RequestInit, csrfToken?: string): RequestInit {
  const headers = new Headers(init.headers);
  if (csrfToken !== undefined) headers.set('x-csrf-token', csrfToken);
  return { ...init, credentials: 'include', headers };
}

export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const method = requestMethod(init);
  if (SAFE_METHODS.has(method)) return fetch(input, withCredentials(init));

  const token = getCsrfToken() ?? await refreshCsrfToken();
  const response = await fetch(input, withCredentials(init, token));
  if (response.status !== 403) return response;

  const refreshedToken = await refreshCsrfToken();
  return fetch(input, withCredentials(init, refreshedToken));
}
