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

  it('uses a credentialed request with CSRF and never retries a rejected POST', async () => {
    authState.getCsrfToken.mockReturnValue('first-token');
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, { status: 403 }));
    vi.stubGlobal('fetch', fetchMock);

    await apiFetch('/api/customers/1', { body: '{}', method: 'PUT' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ credentials: 'include' });
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('x-csrf-token')).toBe('first-token');
  });

  it('obtains a CSRF token before the first protected mutation', async () => {
    authState.getCsrfToken.mockReturnValue(null);
    authState.refreshCsrfToken.mockResolvedValue('issued-token');
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);

    await apiFetch('/api/orders', { body: '{}', method: 'POST' });

    expect(authState.refreshCsrfToken).toHaveBeenCalledTimes(1);
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('x-csrf-token')).toBe('issued-token');
  });
});
