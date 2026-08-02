'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, type Frame } from '@/lib/api';
import { EmptyState } from '@/lib/brand/EmptyState';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  DISPONIVEL: { label: 'Disponível', className: 'ok' },
  RESERVADA: { label: 'Reservada', className: 'attention' },
  VENDIDA: { label: 'Vendida', className: 'info' },
  MANUTENCAO: { label: 'Manutenção', className: 'attention' },
  DANIFICADA: { label: 'Danificada', className: 'critical' },
};

export default function ArmacoesPage() {
  const router = useRouter();
  const [frames, setFrames] = useState<Frame[] | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listFrames()
      .then((r) => setFrames(r.frames))
      .catch(() => setError('Não foi possível carregar as armações.'));
  }, []);

  async function handleSearch(value: string) {
    setSearch(value);
    try {
      const r = await api.listFrames(value);
      setFrames(r.frames);
    } catch {
      setError('Não foi possível buscar armações.');
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Armações</h1>
          <p>Itens únicos, tamanho, cor, material e estado</p>
        </div>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => router.push('/dashboard/armacoes/nova')}>
            <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova armação
          </button>
        </div>
      </div>

      {error && <div className="auth-error">{error}</div>}

      <div className="toolbar">
        <input
          className="input"
          style={{ flex: 1 }}
          placeholder="Buscar marca, modelo ou código..."
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
        />
      </div>

      {frames === null ? null : frames.length === 0 ? (
        <div className="card">
          <EmptyState
            illustration="empty-stock"
            title="Nenhuma armação cadastrada ainda"
            description="Cadastre suas armações como itens únicos, com código, estado e localização."
            action={
              <button className="btn btn-primary" style={{ width: 'auto' }} onClick={() => router.push('/dashboard/armacoes/nova')}>
                <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova armação
              </button>
            }
          />
        </div>
      ) : (
        <div className="product-grid">
          {frames.map((f) => {
            const status = STATUS_LABEL[f.status] ?? { label: f.status, className: 'info' };
            return (
              <div className="product-card" key={f.id} onClick={() => router.push(`/dashboard/armacoes/${f.id}`)}>
                <div className="frame-img">
                  <div className="glasses">
                    <i />
                  </div>
                </div>
                <b style={{ display: 'block', margin: '10px 0 4px', fontSize: 11 }}>{f.brand}</b>
                <span className="muted" style={{ fontSize: 9 }}>
                  {f.code}
                  {f.aro && f.ponte ? ` • ${Number(f.aro)}□${Number(f.ponte)}` : ''}
                  {f.material ? ` • ${f.material.toLowerCase()}` : ''}
                </span>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginTop: 10,
                  }}
                >
                  <span className="muted" style={{ fontSize: 10 }}>
                    {f.color ?? '—'}
                  </span>
                  <span className={`status ${status.className}`}>{status.label}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
