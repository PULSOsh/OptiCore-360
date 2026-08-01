const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(response.status, data.error ?? 'erro_desconhecido');
  }

  return data as T;
}

export interface RegisterInput {
  companyName: string;
  unitName: string;
  userName: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface MeResponse {
  user: { id: string; name: string; email: string };
  tenant: { id: string; name: string; plan: string; status: string } | null;
  memberships: { unit: { id: string; name: string; type: string }; role: { id: string; name: string } }[];
}

export const api = {
  register: (input: RegisterInput) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(input) }),
  login: (input: LoginInput) => request('/auth/login', { method: 'POST', body: JSON.stringify(input) }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request<MeResponse>('/auth/me'),
};
