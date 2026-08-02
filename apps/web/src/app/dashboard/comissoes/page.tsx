'use client';

import { useEffect, useState } from 'react';
import { api, type CommissionRule, type CommissionEntry } from '@/lib/api';
import { EmptyState } from '@/lib/brand/EmptyState';

function currency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function ComissoesPage() {
  const now = new Date();

  const [rules, setRules] = useState<CommissionRule[] | null>(null);
  const [commissions, setCommissions] = useState<CommissionEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [percentage, setPercentage] = useState('');
  const [saving, setSaving] = useState(false);

  async function reload() {
    try {
      const { commissions } = await api.listCommissions(now.getFullYear(), now.getMonth() + 1);
      setCommissions(commissions);
    } catch {
      setError('Não foi possível carregar as comissões.');
    }

    try {
      const { rules } = await api.listCommissionRules();
      setRules(rules);
    } catch {
      setRules(null);
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSaveRule(roleId: string) {
    setSaving(true);
    try {
      await api.upsertCommissionRule(roleId, Number(percentage) || 0);
      setEditingRoleId(null);
      setPercentage('');
      reload();
    } catch {
      setError('Não foi possível salvar o percentual de comissão.');
    } finally {
      setSaving(false);
    }
  }

  const totalCommission = commissions.reduce((sum, c) => sum + c.commission, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Comissões</h1>
          <p>Comissão por vendedor no período atual</p>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      {rules && (
        <div className="card table-card" style={{ marginBottom: 16 }}>
          <div className="card-title">
            <h3>Percentual por papel</h3>
          </div>
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Papel</th>
                  <th>Percentual</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {rules.map((r) => (
                  <tr key={r.roleId}>
                    <td>{r.roleName}</td>
                    <td>
                      {editingRoleId === r.roleId ? (
                        <input
                          type="number"
                          step="0.1"
                          style={{ width: 100 }}
                          value={percentage}
                          onChange={(e) => setPercentage(e.target.value)}
                        />
                      ) : (
                        `${r.percentage ? Number(r.percentage).toFixed(1) : '0.0'}%`
                      )}
                    </td>
                    <td>
                      {editingRoleId === r.roleId ? (
                        <>
                          <button className="btn-link" disabled={saving} onClick={() => handleSaveRule(r.roleId)}>
                            salvar
                          </button>{' '}
                          <button className="btn-link" onClick={() => setEditingRoleId(null)}>
                            cancelar
                          </button>
                        </>
                      ) : (
                        <button
                          className="btn-link"
                          onClick={() => {
                            setEditingRoleId(r.roleId);
                            setPercentage(r.percentage ? String(Number(r.percentage)) : '');
                          }}
                        >
                          editar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card table-card">
        <div className="card-title">
          <h3>Comissão do período — total {currency(totalCommission)}</h3>
        </div>
        {commissions.length === 0 ? (
          <EmptyState
            illustration="empty-finance"
            title="Nenhuma comissão calculada"
            description="Comissões aparecem aqui conforme vendas forem concluídas neste período."
          />
        ) : (
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Vendedor</th>
                  <th>Total vendido</th>
                  <th>Comissão</th>
                </tr>
              </thead>
              <tbody>
                {commissions.map((c) => (
                  <tr key={c.userId}>
                    <td>{c.userName}</td>
                    <td>{currency(c.salesTotal)}</td>
                    <td>{currency(c.commission)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
