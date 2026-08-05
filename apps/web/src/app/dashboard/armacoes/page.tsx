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
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [printing, setPrinting] = useState(false);

  function toggleSelected(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handlePrintSelected() {
    if (selectedIds.size === 0) return;
    setError(null);
    setPrinting(true);
    try {
      const blob = await api.generateLabelsPdf({ template: 'ARMACAO', ids: Array.from(selectedIds) });
      window.open(URL.createObjectURL(blob), '_blank');
    } catch {
      setError('Não foi possível gerar as etiquetas selecionadas.');
    } finally {
      setPrinting(false);
    }
  }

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
          <button
            className="btn btn-secondary"
            onClick={() => {
              setSelectMode((v) => !v);
              setSelectedIds(new Set());
            }}
          >
            {selectMode ? 'Cancelar seleção' : 'Imprimir etiquetas'}
          </button>
          <button className="btn btn-primary" onClick={() => router.push('/dashboard/armacoes/nova')}>
            <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova armação
          </button>
        </div>
      </div>

      {error && <div className="auth-error">{error}</div>}

      {selectMode && (
        <div className="card" style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 13 }}>{selectedIds.size} armação(ões) selecionada(s)</span>
          <button className="btn btn-primary" style={{ width: 'auto' }} disabled={selectedIds.size === 0 || printing} onClick={handlePrintSelected}>
            {printing ? 'Gerando PDF...' : 'Gerar etiquetas'}
          </button>
        </div>
      )}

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
              <div
                className="product-card"
                key={f.id}
                style={selectMode && selectedIds.has(f.id) ? { outline: '2px solid var(--green-900)' } : undefined}
                onClick={() => (selectMode ? toggleSelected(f.id) : router.push(`/dashboard/armacoes/${f.id}`))}
              >
                <div className="frame-img" style={{ position: 'relative' }}>
                  {selectMode && (
                    <input
                      type="checkbox"
                      checked={selectedIds.has(f.id)}
                      onChange={() => toggleSelected(f.id)}
                      onClick={(e) => e.stopPropagation()}
                      style={{ position: 'absolute', top: 8, left: 8, width: 18, height: 18 }}
                    />
                  )}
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
                <div style={{ marginTop: 4 }}>
                  <b style={{ fontSize: 12 }}>
                    {f.price ? Number(f.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : 'sem preço definido'}
                  </b>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
