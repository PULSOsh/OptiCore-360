'use client';

import { useEffect, useState } from 'react';
import { api, ApiError, type AdminTenant } from '@/lib/api';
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
  const [tenants, setTenants] = useState<AdminTenant[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    try {
      const { tenants } = await api.listAdminTenants();
      setTenants(tenants);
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
      <div style={{ padding: 40, fontFamily: 'sans-serif' }}>
        <h2>Acesso restrito</h2>
        <p>Esta área é exclusiva da administração da plataforma OptiCore 360.</p>
      </div>
    );
  }

  return (
    <div style={{ padding: 32, fontFamily: 'sans-serif', maxWidth: 1100, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0 }}>Admin SaaS · OptiCore 360</h1>
          <p style={{ color: '#666', fontSize: 13 }}>Painel somente leitura das empresas (tenants) da plataforma</p>
        </div>
        <span style={{ fontSize: 12, color: '#666' }}>{me.user.email}</span>
      </div>

      {error === 'forbidden' && <p style={{ color: 'crimson' }}>Você não tem acesso de super-admin.</p>}
      {error && error !== 'forbidden' && <p style={{ color: 'crimson' }}>{error}</p>}

      {!tenants ? (
        <p>Carregando...</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid #ddd' }}>
                <th style={{ padding: 8 }}>Empresa</th>
                <th style={{ padding: 8 }}>Plano</th>
                <th style={{ padding: 8 }}>Status</th>
                <th style={{ padding: 8 }}>Usuários</th>
                <th style={{ padding: 8 }}>Unidades</th>
                <th style={{ padding: 8 }}>Clientes</th>
                <th style={{ padding: 8 }}>Criado em</th>
                <th style={{ padding: 8 }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {tenants.map((t) => {
                const statusInfo = STATUS_LABEL[t.status] ?? { label: t.status, className: '' };
                return (
                  <tr key={t.id} style={{ borderBottom: '1px solid #eee' }}>
                    <td style={{ padding: 8 }}>{t.name}</td>
                    <td style={{ padding: 8 }}>{t.plan}</td>
                    <td style={{ padding: 8 }}>{statusInfo.label}</td>
                    <td style={{ padding: 8 }}>{t.userCount}</td>
                    <td style={{ padding: 8 }}>{t.unitCount}</td>
                    <td style={{ padding: 8 }}>{t.customerCount}</td>
                    <td style={{ padding: 8 }}>{new Date(t.createdAt).toLocaleDateString('pt-BR')}</td>
                    <td style={{ padding: 8 }}>
                      <select
                        value={t.status}
                        onChange={(e) => handleStatusChange(t.id, e.target.value)}
                        style={{ fontSize: 12 }}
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
      )}
    </div>
  );
}
