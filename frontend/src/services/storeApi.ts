import { apiPath } from './apiBase';
import { apiFetch } from './apiClient';

export interface StoreIdentity {
  id: string;
  name: string;
  tradeName: string | null;
  cnpj: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zipCode: string | null;
  logoPath: string | null;
}

export async function fetchStoreIdentity(): Promise<StoreIdentity> {
  const response = await apiFetch(apiPath('/api/store/identity'));
  if (!response.ok) {
    throw new Error('Falha ao buscar identidade da loja.');
  }
  return response.json();
}

export async function updateStoreIdentity(
  data: Partial<StoreIdentity>,
): Promise<StoreIdentity> {
  const response = await apiFetch(apiPath('/api/store/identity'), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody.message || 'Falha ao atualizar identidade da loja.');
  }
  return response.json();
}

export async function uploadStoreLogo(file: File): Promise<{ logoPath: string }> {
  const formData = new FormData();
  formData.append('logo', file);

  const response = await apiFetch(apiPath('/api/store/logo'), {
    method: 'POST',
    // Do not set Content-Type, let the browser set it with the boundary
    body: formData,
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody.message || 'Falha ao fazer upload do logo.');
  }
  return response.json();
}
