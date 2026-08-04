'use client';

import { useEffect, useMemo, useState } from 'react';
import { api, ApiError, type AdminOverview } from '@/lib/api';
import { useMe } from '@/lib/me-context';

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  TRIAL: { label: 'Teste grátis', className: 'attention' }, ATIVO: { label: 'Ativo', className: 'ok' },
  INADIMPLENTE: { label: 'Inadimplente', className: 'critical' }, SUSPENSO: { label: 'Suspenso', className: 'critical' },
};
const FILTERS = ['TODOS', 'ATIVO', 'TRIAL', 'INADIMPLENTE', 'SUSPENSO'];
const formatNumber = new Intl.NumberFormat('pt-BR');

export default function AdminPage() {
  const me = useMe();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('TODOS');
  const [updating, setUpdating] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  async function reload() {
    setError(null);
    try { setOverview(await api.listAdminTenants()); setUpdatedAt(new Date()); }
    catch (err) { setError(err instanceof ApiError && err.status === 403 ? 'forbidden' : 'Não foi possível carregar as empresas.'); }
  }
  useEffect(() => { if (me.user.isSuperAdmin) void reload(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const tenants = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('pt-BR');
    return (overview?.tenants ?? []).filter((tenant) =>
      (!term || tenant.name.toLocaleLowerCase('pt-BR').includes(term) || tenant.plan.toLocaleLowerCase('pt-BR').includes(term)) &&
      (filter === 'TODOS' || tenant.status === filter));
  }, [overview, query, filter]);

  async function changeStatus(id: string, status: string) {
    const tenant = overview?.tenants.find((item) => item.id === id);
    if (!tenant || tenant.status === status) return;
    if (['SUSPENSO', 'INADIMPLENTE'].includes(status) && !window.confirm(`Confirma alterar ${tenant.name} para ${STATUS_LABEL[status].label}?`)) return;
    setUpdating(id); setError(null);
    try { await api.updateAdminTenantStatus(id, status); await reload(); }
    catch { setError('Não foi possível atualizar o status da empresa.'); }
    finally { setUpdating(null); }
  }

  if (!me.user.isSuperAdmin) return <main className="admin-shell admin-restricted"><section className="card"><span className="admin-eyebrow">OptiCore 360</span><h1>Acesso restrito</h1><p className="muted">Esta área é exclusiva do administrador da plataforma.</p></section></main>;

  const metrics = overview ? [
    ['Empresas', overview.summary.totalTenants, 'cadastradas', 'dark'], ['Operação ativa', overview.summary.activeTenants, 'empresas ativas', 'green'],
    ['Em avaliação', overview.summary.trialTenants, 'planos em teste', 'amber'], ['Usuários', overview.summary.totalUsers, 'acessos criados', 'blue'],
    ['Clientes', overview.summary.totalCustomers, 'na plataforma', 'violet'], ['Vendas', overview.summary.totalSales, 'registradas', 'teal'],
    ['Ordens de serviço', overview.summary.totalServiceOrders, 'em todas as óticas', 'rose'],
  ] as const : [];

  return <main className="admin-shell">
    <header className="admin-hero"><div><span className="admin-eyebrow">Central do proprietário</span><h1>Visão geral da plataforma</h1><p>Acompanhe empresas, operação e volume de dados em um só lugar.</p></div><div className="admin-profile"><span className="admin-avatar">G</span><span><strong>Gustavo</strong><small>{me.user.email}</small></span><span className="status ok">Super ADM</span></div></header>
    {error === 'forbidden' && <div className="auth-error" role="alert">Seu acesso administrativo não está ativo.</div>}
    {error && error !== 'forbidden' && <div className="auth-error" role="alert">{error}</div>}
    {!overview ? <section className="card admin-loading">Carregando visão administrativa…</section> : <>
      <section className="admin-metrics" aria-label="Indicadores gerais">{metrics.map(([label, value, detail, tone]) => <article className={`admin-metric admin-metric-${tone}`} key={label}><span>{label}</span><strong>{formatNumber.format(value)}</strong><small>{detail}</small></article>)}</section>
      <section className="admin-section-head"><div><span className="admin-eyebrow">Gestão de contas</span><h2>Empresas da plataforma</h2><p>{tenants.length} de {overview.summary.totalTenants} empresas exibidas</p></div><div className="admin-refresh"><span>{updatedAt ? `Atualizado às ${updatedAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}</span><button className="btn secondary" onClick={() => void reload()}>Atualizar dados</button></div></section>
      <section className="card table-card admin-table-card"><div className="admin-toolbar"><input aria-label="Buscar empresa" className="input admin-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por empresa ou plano"/><div className="admin-filters">{FILTERS.map((status) => <button key={status} className={`chip ${filter === status ? 'active' : ''}`} onClick={() => setFilter(status)}>{status === 'TODOS' ? 'Todos' : STATUS_LABEL[status].label}</button>)}</div></div>
        <div className="table-scroll"><table className="table admin-table"><thead><tr><th>Empresa</th><th>Status</th><th>Plano</th><th>Usuários</th><th>Unidades</th><th>Clientes</th><th>Vendas</th><th>OS</th><th>Desde</th><th>Gerenciar</th></tr></thead><tbody>{tenants.map((tenant) => { const status = STATUS_LABEL[tenant.status] ?? { label: tenant.status, className: 'info' }; return <tr key={tenant.id}><td><strong className="admin-company-name">{tenant.name}</strong><small className="admin-company-meta">{tenant.prescriptionCount} receitas · {tenant.frameCount + tenant.lensCount} produtos</small></td><td><span className={`status ${status.className}`}>{status.label}</span></td><td>{tenant.plan}</td><td>{formatNumber.format(tenant.userCount)}</td><td>{formatNumber.format(tenant.unitCount)}</td><td>{formatNumber.format(tenant.customerCount)}</td><td>{formatNumber.format(tenant.saleCount)}</td><td>{formatNumber.format(tenant.serviceOrderCount)}</td><td>{new Date(tenant.createdAt).toLocaleDateString('pt-BR')}</td><td><select aria-label={`Alterar status de ${tenant.name}`} className="input admin-status-select" disabled={updating === tenant.id} value={tenant.status} onChange={(event) => void changeStatus(tenant.id, event.target.value)}>{FILTERS.slice(1).map((item) => <option key={item} value={item}>{STATUS_LABEL[item].label}</option>)}</select></td></tr>; })}</tbody></table>{!tenants.length && <div className="empty-state">Nenhuma empresa encontrada com esses filtros.</div>}</div>
      </section>
    </>}
  </main>;
}
