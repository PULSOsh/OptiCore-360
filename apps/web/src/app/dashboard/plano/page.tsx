'use client';

import { useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useMe } from '@/lib/me-context';

const PLANS: { value: string; label: string; description: string }[] = [
  { value: 'BASICO', label: 'Básico', description: 'Núcleo óptico, clientes e catálogo.' },
  { value: 'PROFISSIONAL', label: 'Profissional', description: 'Inclui vendas, financeiro, estoque e CRM.' },
  { value: 'ENTERPRISE', label: 'Enterprise', description: 'Multiunidade completo, metas e comissões.' },
];

const STATUS_LABEL: Record<string, string> = {
  TRIAL: 'Teste grátis',
  ATIVO: 'Ativo',
  INADIMPLENTE: 'Inadimplente',
  SUSPENSO: 'Suspenso',
};

export default function PlanoPage() {
  const me = useMe();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  async function handleChangePlan(plan: string) {
    setError(null);
    setSaving(plan);
    try {
      await api.updateTenantPlan(plan);
      window.location.reload();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Apenas o proprietário pode alterar o plano da conta.');
      } else {
        setError('Não foi possível alterar o plano.');
      }
      setSaving(null);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Plano e assinatura</h1>
          <p>Gerencie o plano da {me.tenant?.name}</p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-title">
          <h3>Plano atual</h3>
        </div>
        <div className="list-row">
          <span style={{ fontSize: 12 }}>Plano</span>
          <span />
          <b>{PLANS.find((p) => p.value === me.tenant?.plan)?.label ?? me.tenant?.plan}</b>
        </div>
        <div className="list-row">
          <span style={{ fontSize: 12 }}>Status</span>
          <span />
          <span className="status ok">{STATUS_LABEL[me.tenant?.status ?? ''] ?? me.tenant?.status}</span>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="grid grid-3">
        {PLANS.map((plan) => {
          const isCurrent = plan.value === me.tenant?.plan;
          return (
            <div className="card" key={plan.value}>
              <div className="card-title">
                <h3>{plan.label}</h3>
                {isCurrent && <span className="status ok">Atual</span>}
              </div>
              <p style={{ fontSize: 12 }} className="muted">
                {plan.description}
              </p>
              {!isCurrent && (
                <button
                  className="btn btn-secondary"
                  style={{ marginTop: 12 }}
                  disabled={saving === plan.value}
                  onClick={() => handleChangePlan(plan.value)}
                >
                  {saving === plan.value ? 'Alterando...' : `Mudar para ${plan.label}`}
                </button>
              )}
            </div>
          );
        })}
      </div>

      <p className="muted" style={{ fontSize: 11, marginTop: 16 }}>
        A alteração de plano é feita diretamente aqui, sem processamento de pagamento — a integração de cobrança
        recorrente ainda não está disponível.
      </p>
    </>
  );
}
