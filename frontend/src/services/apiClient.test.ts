import { afterEach, describe, expect, it, vi } from 'vitest';

const authState = vi.hoisted(() => ({
  getCsrfToken: vi.fn<() => string | null>(),
  refreshCsrfToken: vi.fn<() => Promise<string>>(),
}));

vi.mock('../auth/authApi', () => authState);

import { apiFetch } from './apiClient';

describe('apiFetch', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    authState.getCsrfToken.mockReset();
    authState.refreshCsrfToken.mockReset();
  });

  it('uses credentialed requests and retries a rejected mutation with a refreshed CSRF token', async () => {
    authState.getCsrfToken.mockReturnValue('first-token');
    authState.refreshCsrfToken.mockResolvedValue('fresh-token');
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    await apiFetch('/api/customers/1', { body: '{}', method: 'PUT' });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ credentials: 'include' });
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('x-csrf-token')).toBe('first-token');
    expect(new Headers(fetchMock.mock.calls[1][1]?.headers).get('x-csrf-token')).toBe('fresh-token');
  });
});
