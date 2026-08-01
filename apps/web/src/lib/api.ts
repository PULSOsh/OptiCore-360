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

export interface Customer {
  id: string;
  unitId: string;
  name: string;
  cpf: string | null;
  birthDate: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  isActive: boolean;
  personalDataConsent: string;
  clinicalDataConsent: string;
  marketingConsent: string;
  createdAt: string;
}

export interface Dependent {
  id: string;
  name: string;
  birthDate: string | null;
  relationship: string | null;
}

export interface Prescription {
  id: string;
  professionalName: string | null;
  issuedAt: string;
  expiresAt: string | null;
  notes: string | null;
  createdAt: string;
  odSpherical: string | null;
  odCylinder: string | null;
  odAxis: number | null;
  odAddition: string | null;
  odPrism: string | null;
  odPrismBase: string | null;
  oeSpherical: string | null;
  oeCylinder: string | null;
  oeAxis: number | null;
  oeAddition: string | null;
  oePrism: string | null;
  oePrismBase: string | null;
}

export interface CustomerDetail extends Customer {
  dependents: Dependent[];
  prescriptions: Prescription[];
}

export interface CreateCustomerInput {
  unitId: string;
  name: string;
  cpf?: string;
  birthDate?: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
}

export interface EyeInput {
  spherical?: number;
  cylinder?: number;
  axis?: number;
  addition?: number;
  prism?: number;
  prismBase?: string;
}

export interface CreatePrescriptionInput {
  professionalName?: string;
  issuedAt: string;
  expiresAt?: string;
  notes?: string;
  od?: EyeInput;
  oe?: EyeInput;
}

export const api = {
  register: (input: RegisterInput) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(input) }),
  login: (input: LoginInput) => request('/auth/login', { method: 'POST', body: JSON.stringify(input) }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request<MeResponse>('/auth/me'),

  listCustomers: (search?: string) =>
    request<{ customers: Customer[] }>(`/customers${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  createCustomer: (input: CreateCustomerInput) =>
    request<{ customer: Customer }>('/customers', { method: 'POST', body: JSON.stringify(input) }),
  getCustomer: (id: string) => request<{ customer: CustomerDetail }>(`/customers/${id}`),

  createPrescription: (customerId: string, input: CreatePrescriptionInput) =>
    request<{ prescription: Prescription }>(`/customers/${customerId}/prescriptions`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
