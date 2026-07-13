import { afterEach, describe, expect, it, vi } from 'vitest';

import { changePassword, login, logout } from './authApi';

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), { headers: { 'content-type': 'application/json' }, status });
}

describe('authApi', () => {
  afterEach(() => vi.restoreAllMocks());

  it('uses credentialed login, password update and logout requests with the current CSRF token', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ csrfToken: 'login-csrf', user: { id: 'user-1', mustChangePassword: false, name: 'Marina', role: 'ADMIN' } }))
      .mockResolvedValueOnce(jsonResponse({ csrfToken: 'changed-csrf' }))
      .mockResolvedValueOnce(jsonResponse({ csrfToken: 'fresh-csrf' }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    await login('marina@opticore.test', 'senha-de-teste');
    await changePassword('NovaSenha#2026');
    await logout();

    expect(fetchMock).toHaveBeenCalledTimes(4);
    for (const [, init] of fetchMock.mock.calls) expect(init).toMatchObject({ credentials: 'include' });
    expect(new Headers(fetchMock.mock.calls[1][1]?.headers).get('x-csrf-token')).toBe('login-csrf');
    expect(new Headers(fetchMock.mock.calls[3][1]?.headers).get('x-csrf-token')).toBe('fresh-csrf');
  });
});
