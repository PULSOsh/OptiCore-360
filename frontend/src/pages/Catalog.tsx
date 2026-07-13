import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Plus, Search, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';

import { EmptyState, PageHeader, SurfaceCard } from '../components/PageChrome';
import { apiPath } from '../services/apiBase';
import { apiFetch } from '../services/apiClient';

interface LensTreatment {
  id: string;
  name: string;
  priceCents: number;
  active: boolean;
}

interface LensCatalogItem {
  id: string;
  supplier: string;
  product: string;
  lensIndex: number;
  design: string;
  sphereMin: number;
  sphereMax: number;
  cylinderMin: number;
  cylinderMax: number;
  active: boolean;
  treatments: LensTreatment[];
}

const catalogEndpoint = apiPath('/api/catalog/lenses');

function money(cents: number) {
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function gradeRange(minimum: number, maximum: number) {
  return `${minimum.toFixed(2)} até ${maximum.toFixed(2)}`;
}

export function Catalog() {
  const [rows, setRows] = useState<LensCatalogItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deletingId, setDeletingId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await apiFetch(catalogEndpoint);
      if (!response.ok) throw new Error('Não foi possível carregar o catálogo.');
      setRows((await response.json()) as LensCatalogItem[]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Falha ao carregar o catálogo.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredRows = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR');
    if (!term) return rows;
    return rows.filter((row) =>
      [row.supplier, row.product, row.design, ...row.treatments.map((item) => item.name)]
        .join(' ')
        .toLocaleLowerCase('pt-BR')
        .includes(term),
    );
  }, [rows, search]);

  async function removeLens(row: LensCatalogItem) {
    if (!window.confirm(`Excluir ${row.product} do catálogo?`)) return;
    setDeletingId(row.id);
    setError('');
    try {
      const response = await apiFetch(`${catalogEndpoint}/${row.id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Não foi possível excluir esta lente.');
      setRows((current) => current.filter((item) => item.id !== row.id));
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Falha ao excluir a lente.');
    } finally {
      setDeletingId('');
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Catálogo comercial"
        title="Tabela de lentes"
        description="Consulte preços finais, faixas de grau e tratamentos disponíveis para usar nas vendas."
        actions={
          <Link
            to="/catalog/new"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-brandPrimary px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-brandPrimary/90"
          >
            <Plus size={17} /> Cadastrar lente
          </Link>
        }
      />

      <SurfaceCard className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search
              size={17}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-textMuted"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar fornecedor, produto ou tratamento"
              className="min-h-11 w-full rounded-2xl border border-border/80 bg-background pl-11 pr-4 text-sm outline-none transition focus:border-brandPrimary focus:ring-4 focus:ring-brandPrimary/10"
            />
          </div>
          <p className="text-sm text-textSecondary">
            <strong className="text-textPrimary">{filteredRows.length}</strong>{' '}
            {filteredRows.length === 1 ? 'lente encontrada' : 'lentes encontradas'}
          </p>
        </div>
      </SurfaceCard>

      {error ? (
        <div className="flex items-start gap-3 rounded-2xl border border-danger/20 bg-danger/10 p-4 text-sm text-danger">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {loading ? (
        <SurfaceCard className="p-8 text-center text-sm text-textSecondary">
          Carregando tabela de lentes...
        </SurfaceCard>
      ) : filteredRows.length ? (
        <>
          <div className="grid gap-3 md:hidden">
            {filteredRows.map((row) => (
              <SurfaceCard key={row.id} className="overflow-hidden p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-textMuted">
                      {row.supplier}
                    </p>
                    <h2 className="mt-1 truncate font-display text-xl font-semibold">
                      {row.product}
                    </h2>
                    <p className="mt-1 text-sm text-textSecondary">
                      Índice {row.lensIndex} · {row.design}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Excluir ${row.product}`}
                    disabled={deletingId === row.id}
                    onClick={() => void removeLens(row)}
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-danger transition hover:bg-danger/10 disabled:opacity-40"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-surface-alt p-4 text-sm">
                  <div>
                    <span className="block text-xs text-textMuted">Esférico</span>
                    <strong>{gradeRange(row.sphereMin, row.sphereMax)}</strong>
                  </div>
                  <div>
                    <span className="block text-xs text-textMuted">Cilíndrico</span>
                    <strong>{gradeRange(row.cylinderMin, row.cylinderMax)}</strong>
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  {row.treatments.map((treatment) => (
                    <div key={treatment.id} className="flex justify-between gap-3 text-sm">
                      <span className="text-textSecondary">{treatment.name}</span>
                      <strong>{money(treatment.priceCents)}</strong>
                    </div>
                  ))}
                </div>
              </SurfaceCard>
            ))}
          </div>

          <SurfaceCard className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-surface-alt text-xs uppercase tracking-[0.16em] text-textMuted">
                  <tr>
                    <th className="px-5 py-4">Fornecedor e produto</th>
                    <th className="px-4 py-4">Índice</th>
                    <th className="px-4 py-4">Design</th>
                    <th className="px-4 py-4">Faixa esférica</th>
                    <th className="px-4 py-4">Faixa cilíndrica</th>
                    <th className="px-4 py-4">Tratamentos e preços</th>
                    <th className="w-16 px-4 py-4" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {filteredRows.map((row) => (
                    <tr key={row.id} className="align-top transition hover:bg-surface-alt/45">
                      <td className="px-5 py-4">
                        <strong className="block text-textPrimary">{row.product}</strong>
                        <span className="text-xs text-textMuted">{row.supplier}</span>
                      </td>
                      <td className="px-4 py-4 font-semibold">{row.lensIndex}</td>
                      <td className="px-4 py-4">{row.design}</td>
                      <td className="px-4 py-4">{gradeRange(row.sphereMin, row.sphereMax)}</td>
                      <td className="px-4 py-4">{gradeRange(row.cylinderMin, row.cylinderMax)}</td>
                      <td className="px-4 py-4">
                        <div className="space-y-1.5">
                          {row.treatments.map((treatment) => (
                            <div key={treatment.id} className="flex justify-between gap-4">
                              <span className="text-textSecondary">{treatment.name}</span>
                              <strong>{money(treatment.priceCents)}</strong>
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          aria-label={`Excluir ${row.product}`}
                          disabled={deletingId === row.id}
                          onClick={() => void removeLens(row)}
                          className="grid h-10 w-10 place-items-center rounded-xl text-danger transition hover:bg-danger/10 disabled:opacity-40"
                        >
                          <Trash2 size={17} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SurfaceCard>
        </>
      ) : (
        <SurfaceCard className="p-5">
          <EmptyState
            title={search ? 'Nenhuma lente encontrada' : 'Seu catálogo ainda está vazio'}
            description={
              search
                ? 'Tente buscar por outro fornecedor, produto ou tratamento.'
                : 'Cadastre a primeira lente com faixa de grau e preço final para disponibilizá-la nas vendas.'
            }
            action={
              search ? undefined : (
                <Link
                  to="/catalog/new"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brandPrimary px-5 text-sm font-semibold text-white"
                >
                  <Plus size={17} /> Cadastrar primeira lente
                </Link>
              )
            }
          />
        </SurfaceCard>
      )}
    </div>
  );
}
