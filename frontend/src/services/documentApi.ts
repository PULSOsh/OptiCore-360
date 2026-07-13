import { apiPath } from './apiBase';
import { apiFetch } from './apiClient';

export interface DocumentSnapshotMeta {
  id: string;
  type: string;
  version: number;
  createdAt: string;
  status: string;
}

export async function getDocumentByReference(referenceId: string): Promise<DocumentSnapshotMeta | null> {
  const response = await apiFetch(apiPath(`/api/documents/reference/${referenceId}`));
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Não foi possível verificar o documento.');
  return response.json();
}

export function getDocumentDownloadUrl(snapshotId: string): string {
  return apiPath(`/api/documents/${snapshotId}/download`);
}
