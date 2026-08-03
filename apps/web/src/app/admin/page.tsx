'use client';

import { useEffect, useState } from 'react';
import { api, ApiError, type AdminOverview } from '@/lib/api';
import { useMe } from '@/lib/me-context';

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  TRIAL: { label: 'Teste grátis', className: 'attention' },
  ATIVO: { label: 'Ativo', className: 'ok' },
  INADIMPLENTE: { label: 'Inadimplente', className: 'critical' },
  SUSPENSO: { label: 'Suspenso', className: 'critical' },
};

const STATUS_OPTIONS = ['TRIAL', 'ATIVO', 'INADIMPLENTE', 'SUSPENSO'];

export default function AdminPage() {
  const me = useMe();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    try {
      const result = await api.listAdminTenants();
      setOverview(result);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('forbidden');
      } else {
        setError('Não foi possível carregar os tenants.');
      }
    }
  }

  useEffect(() => {
    if (me.user.isSuperAdmin) reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleStatusChange(id: string, status: string) {
    setError(null);
    try {
      await api.updateAdminTenantStatus(id, status);
      reload();
    } catch {
      setError('Não foi possível atualizar o status do tenant.');
    }
  }

  if (!me.user.isSuperAdmin) {
    return (
      <div style={{ maxWidth: 480, margin: '80px auto', padding: '0 20px' }}>
        <div className="card">
          <div className="card-title">
            <h3>Acesso restrito</h3>
          </div>
          <p className="muted" style={{ fontSize: 13 }}>
            Esta área é exclusiva da administração da plataforma OptiCore 360.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '32px 20px' }}>
      <div className="page-head">
        <div>
          <h1>Admin SaaS · OptiCore 360</h1>
          <p>Painel das empresas (tenants) da plataforma</p>
        </div>
        <div className="actions">
          <small className="muted">{me.user.email}</small>
        </div>
      </div>

      {error === 'forbidden' && <div className="auth-error">Você não tem acesso de super-admin.</div>}
      {error && error !== 'forbidden' && <div className="auth-error">{error}</div>}

      {!overview ? (
        <div className="card">
          <div className="empty-state">Carregando...</div>
        </div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 20 }}>
            {[
              ['Empresas', overview.summary.totalTenants],
              ['Ativas', overview.summary.activeTenants],
              ['Em teste', overview.summary.trialTenants],
              ['Usuários', overview.summary.totalUsers],
              ['Clientes', overview.summary.totalCustomers],
              ['Vendas', overview.summary.totalSales],
              ['OS', overview.summary.totalServiceOrders],
            ].map(([label, value]) => (
              <div className="card" key={label} style={{ padding: 18 }}>
                <small className="muted">{label}</small>
                <strong style={{ display: 'block', fontSize: 26, marginTop: 6 }}>{value}</strong>
              </div>
            ))}
          </div>
          <div className="card table-card">
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Empresa</th>
                  <th>Plano</th>
                  <th>Status</th>
                  <th>Usuários</th>
                  <th>Unidades</th>
                  <th>Clientes</th>
                  <th>Vendas</th>
                  <th>OS</th>
                  <th>Criado em</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {overview.tenants.map((t) => {
                  const statusInfo = STATUS_LABEL[t.status] ?? { label: t.status, className: 'info' };
                  return (
                    <tr key={t.id}>
                      <td>{t.name}</td>
                      <td>{t.plan}</td>
                      <td>
                        <span className={`status ${statusInfo.className}`}>{statusInfo.label}</span>
                      </td>
                      <td>{t.userCount}</td>
                      <td>{t.unitCount}</td>
                      <td>{t.customerCount}</td>
                      <td>{t.saleCount}</td>
                      <td>{t.serviceOrderCount}</td>
                      <td>{new Date(t.createdAt).toLocaleDateString('pt-BR')}</td>
                      <td>
                        <select
                          className="input"
                          style={{ height: 32, fontSize: 12 }}
                          value={t.status}
                          onChange={(e) => handleStatusChange(t.id, e.target.value)}
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                              {STATUS_LABEL[s]?.label ?? s}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}
    </div>
  );
}
