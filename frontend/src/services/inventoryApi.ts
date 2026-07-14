import { apiPath } from './apiBase';
import { apiFetch } from './apiClient';

export interface InventoryItem {
  id: string;
  code: string;
  name: string;
  category: 'FRAME' | 'LENS' | 'SUNGLASSES' | 'CONTACT_LENS' | 'ACCESSORY' | 'SERVICE';
  brand: string | null;
  stock: number;
  minStock: number;
  price: number;
}

export async function listInventory(): Promise<InventoryItem[]> {
  const res = await apiFetch(apiPath('/api/inventory'));
  if (!res.ok) throw new Error('Falha ao carregar estoque');
  return res.json();
}

export async function createInventoryItem(data: Omit<InventoryItem, 'id'>): Promise<InventoryItem> {
  const res = await apiFetch(apiPath('/api/inventory'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Falha ao criar item');
  return res.json();
}

export async function requestReport(): Promise<{ jobId: string }> {
  const res = await apiFetch(apiPath('/api/inventory/report'), { method: 'POST' });
  if (!res.ok) throw new Error('Falha ao solicitar relatório');
  return res.json();
}

export async function checkReportStatus(jobId: string): Promise<{ status: string; pdfBase64?: string }> {
  const res = await apiFetch(apiPath(`/api/inventory/report/${encodeURIComponent(jobId)}`));
  if (!res.ok) throw new Error('Falha ao verificar status do relatório');
  return res.json();
}
