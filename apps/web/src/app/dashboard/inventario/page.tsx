'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError, type InventoryCount } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { EmptyState } from '@/lib/brand/EmptyState';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  EM_ANDAMENTO: { label: 'Em andamento', className: 'attention' },
  CONCLUIDA: { label: 'Concluída (aguardando aprovação)', className: 'attention' },
  CANCELADA: { label: 'Cancelada', className: 'critical' },
};

export default function InventarioPage() {
  const router = useRouter();
  const me = useMe();
  const units = me.memberships.map((m) => m.unit);

  const [counts, setCounts] = useState<InventoryCount[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [unitId, setUnitId] = useState(units[0]?.id ?? '');
  const [starting, setStarting] = useState(false);

  async function reload() {
    try {
      const { inventoryCounts } = await api.listInventoryCounts();
      setCounts(inventoryCounts);
    } catch {
      setError('Não foi possível carregar as contagens de inventário.');
    }
  }

  useEffect(() => {
    reload();
  }, []);

  async function handleStart(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setStarting(true);
    try {
      const { inventoryCount } = await api.startInventoryCount(unitId);
      router.push(`/dashboard/inventario/${inventoryCount.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'contagem_ja_em_andamento') {
        setError('Já existe uma contagem em andamento para esta unidade.');
      } else if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para iniciar uma contagem nesta unidade.');
      } else {
        setError('Não foi possível iniciar a contagem.');
      }
    } finally {
      setStarting(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Inventário</h1>
          <p>Contagem física de armações e lentes, com divergência e aprovação</p>
        </div>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => setShowNew((v) => !v)}>
            {showNew ? (
              'Cancelar'
            ) : (
              <>
                <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova contagem
              </>
            )}
          </button>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      {showNew && (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={handleStart}>
          <div className="form-grid">
            {units.length > 1 && (
              <div className="field">
                <label htmlFor="inv-unit">Unidade</label>
                <select id="inv-unit" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <p className="muted" style={{ fontSize: 12 }}>
            O sistema tira uma foto do esperado agora: armações disponíveis e saldo de lentes por unidade.
          </p>
          <div className="actions" style={{ marginLeft: 0, marginTop: 12 }}>
            <button className="btn btn-primary" type="submit" disabled={starting}>
              {starting ? 'Iniciando...' : 'Iniciar contagem'}
            </button>
          </div>
        </form>
      )}

      {counts.length === 0 ? (
        <div className="card">
          <EmptyState
            illustration="no-data"
            title="Nenhuma contagem registrada ainda"
            description="Inicie uma contagem para conferir o estoque físico contra o sistema."
          />
        </div>
      ) : (
        <div className="card table-card">
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Unidade</th>
                  <th>Status</th>
                  <th>Itens</th>
                  <th>Iniciada em</th>
                  <th>Responsável</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {counts.map((c) => {
                  const status = STATUS_LABEL[c.status] ?? { label: c.status, className: 'info' };
                  return (
                    <tr key={c.id} onClick={() => router.push(`/dashboard/inventario/${c.id}`)} style={{ cursor: 'pointer' }}>
                      <td>{c.unit?.name ?? c.unitId}</td>
                      <td>
                        <span className={`status ${status.className}`}>{status.label}</span>
                      </td>
                      <td>{c._count?.items ?? '—'}</td>
                      <td>{new Date(c.startedAt).toLocaleString('pt-BR')}</td>
                      <td>{c.startedBy?.name ?? '—'}</td>
                      <td>
                        <OptiCoreIcon name="chevron-right" size={16} aria-hidden="true" className="muted" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
