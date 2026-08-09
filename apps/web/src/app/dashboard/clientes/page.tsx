'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, type Customer, type ListCustomerFilters } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { EmptyState } from '@/lib/brand/EmptyState';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

const initialFilters: ListCustomerFilters = { status: 'active', sort: 'recent' };

export default function ClientesPage() {
  const router = useRouter();
  const { memberships } = useMe();
  const units = memberships.map((m) => m.unit);
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState<ListCustomerFilters>(initialFilters);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      setError(null);
      try {
        const result = await api.listCustomersFiltered(filters);
        setCustomers(result.customers);
        setTotal(result.total ?? result.customers.length);
      } catch {
        setError('Não foi possível carregar os clientes com estes filtros.');
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [filters]);

  function updateFilter<K extends keyof ListCustomerFilters>(key: K, value: ListCustomerFilters[K]) {
    setFilters((current) => ({ ...current, [key]: value || undefined }));
  }

  const hasCustomFilters = JSON.stringify(filters) !== JSON.stringify(initialFilters);

  return (
    <>
      <div className="page-head">
        <div><h1>Clientes</h1><p>Busca completa e histórico de cadastros</p></div>
        <button className="btn btn-primary" onClick={() => router.push('/dashboard/clientes/novo')}>
          <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Novo cliente
        </button>
      </div>
      {error && <div className="auth-error" role="alert">{error}</div>}
      <div className="card table-card">
        <div className="table-toolbar" style={{ alignItems: 'end', flexWrap: 'wrap' }}>
          <div className="field" style={{ flex: '2 1 260px' }}>
            <label htmlFor="customer-search">Nome, telefone, e-mail ou CPF</label>
            <input id="customer-search" placeholder="Buscar clientes..." value={filters.search ?? ''} onChange={(e) => updateFilter('search', e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="customer-status">Status</label>
            <select id="customer-status" value={filters.status} onChange={(e) => updateFilter('status', e.target.value as ListCustomerFilters['status'])}>
              <option value="active">Ativos</option><option value="archived">Arquivados</option><option value="all">Todos</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="customer-sort">Ordenar</label>
            <select id="customer-sort" value={filters.sort} onChange={(e) => updateFilter('sort', e.target.value as ListCustomerFilters['sort'])}>
              <option value="recent">Criados por último</option><option value="oldest">Mais antigos</option><option value="name_asc">Nome A–Z</option><option value="name_desc">Nome Z–A</option>
            </select>
          </div>
          {units.length > 1 && <div className="field"><label htmlFor="customer-unit">Unidade</label><select id="customer-unit" value={filters.unitId ?? ''} onChange={(e) => updateFilter('unitId', e.target.value)}><option value="">Todas</option>{units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>}
          <div className="field"><label htmlFor="created-from">Criados desde</label><input id="created-from" type="date" value={filters.createdFrom ?? ''} onChange={(e) => updateFilter('createdFrom', e.target.value)} /></div>
          <div className="field"><label htmlFor="created-to">Até</label><input id="created-to" type="date" value={filters.createdTo ?? ''} onChange={(e) => updateFilter('createdTo', e.target.value)} /></div>
          <button type="button" className="btn btn-secondary" disabled={!hasCustomFilters} onClick={() => setFilters(initialFilters)}>Limpar filtros</button>
        </div>
        <div className="muted" aria-live="polite" style={{ padding: '0 16px 12px' }}>{customers === null ? 'Carregando...' : `${total} cliente(s) encontrado(s)`}</div>
        {customers !== null && customers.length === 0 ? <EmptyState illustration="empty-customers" title="Nenhum cliente encontrado" description="Ajuste os filtros ou cadastre um novo cliente." /> : customers && <div className="table-scroll"><table className="table"><thead><tr><th>Nome</th><th>Telefone</th><th>E-mail</th><th>Cadastrado em</th><th>Status</th><th /></tr></thead><tbody>{customers.map((customer) => <tr key={customer.id} onClick={() => router.push(`/dashboard/clientes/${customer.id}`)}><td><b>{customer.name}</b><br /><small className="muted">{customer.cpf ?? 'sem CPF cadastrado'}</small></td><td>{customer.phone ?? '—'}</td><td>{customer.email ?? '—'}</td><td>{new Date(customer.createdAt).toLocaleDateString('pt-BR')}</td><td><span className={`status ${customer.isActive ? 'ok' : 'attention'}`}>{customer.isActive ? 'Ativo' : 'Arquivado'}</span></td><td><OptiCoreIcon name="chevron-right" size={16} aria-hidden="true" /></td></tr>)}</tbody></table></div>}
      </div>
    </>
  );
}
