'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, type Lens } from '@/lib/api';
import { EmptyState } from '@/lib/brand/EmptyState';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

export default function LentesPage() {
  const router = useRouter();
  const [lenses, setLenses] = useState<Lens[] | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listLenses()
      .then((r) => setLenses(r.lenses))
      .catch(() => setError('Não foi possível carregar as lentes.'));
  }, []);

  async function handleSearch(value: string) {
    setSearch(value);
    try {
      const r = await api.listLenses(value);
      setLenses(r.lenses);
    } catch {
      setError('Não foi possível buscar lentes.');
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Catálogo de lentes</h1>
          <p>Fabricante, índice, material e tratamento</p>
        </div>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => router.push('/dashboard/lentes/nova')}>
            <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova lente
          </button>
        </div>
      </div>

      {error && <div className="auth-error">{error}</div>}

      <div className="toolbar">
        <input
          className="input"
          style={{ flex: 1 }}
          placeholder="Buscar fabricante ou linha..."
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
        />
      </div>

      {lenses === null ? null : lenses.length === 0 ? (
        <div className="card">
          <EmptyState
            illustration="empty-stock"
            title="Nenhuma lente cadastrada ainda"
            description="Cadastre fabricantes, linhas, materiais, índices e tratamentos para compor o catálogo."
            action={
              <button className="btn btn-primary" style={{ width: 'auto' }} onClick={() => router.push('/dashboard/lentes/nova')}>
                <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova lente
              </button>
            }
          />
        </div>
      ) : (
        <div className="card table-card">
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Fabricante</th>
                  <th>Linha</th>
                  <th>Desenho</th>
                  <th>Índice</th>
                  <th>Faixa esférica</th>
                  <th>Tratamentos</th>
                  <th>Preço</th>
                </tr>
              </thead>
              <tbody>
                {lenses.map((l) => (
                  <tr
                    key={l.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => router.push(`/dashboard/lentes/${l.id}`)}
                  >
                    <td>{l.manufacturer}</td>
                    <td>{l.line}</td>
                    <td>{l.design}</td>
                    <td>{l.refractiveIndex ? Number(l.refractiveIndex).toFixed(2) : '—'}</td>
                    <td>
                      {l.rangeSphericalMin && l.rangeSphericalMax
                        ? `${Number(l.rangeSphericalMin)} a ${Number(l.rangeSphericalMax)}`
                        : '—'}
                    </td>
                    <td>{l.treatments.length > 0 ? l.treatments.join(', ') : '—'}</td>
                    <td>{l.price ? Number(l.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
