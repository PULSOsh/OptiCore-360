import { apiPath } from './apiBase';
import { apiFetch } from './apiClient';

export interface Professional {
  id: string;
  name: string;
  origin: 'EXTERNAL' | 'INTERNAL';
  specialty: string | null;
  registration: string | null;
  phone: string | null;
  email: string | null;
  clinicName: string | null;
  address: string | null;
  active: boolean;
  createdAt: string;
}

const API = apiPath('/api/schedule/resources/professionals');

export async function listProfessionals(): Promise<Professional[]> {
  const res = await apiFetch(API);
  if (!res.ok) throw new Error('Falha ao listar profissionais');
  return res.json();
}

export async function createProfessional(data: Omit<Professional, 'id' | 'createdAt' | 'active'>): Promise<Professional> {
  const res = await apiFetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Falha ao cadastrar');
  return res.json();
}

export async function updateProfessional(id: string, data: Partial<Professional>): Promise<Professional> {
  const res = await apiFetch(`${API}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Falha ao atualizar');
  return res.json();
}

export async function deleteProfessional(id: string): Promise<void> {
  const res = await apiFetch(`${API}/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Falha ao excluir');
}
