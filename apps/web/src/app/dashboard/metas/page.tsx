'use client';

import { useEffect, useState } from 'react';
import { api, ApiError, type SalesGoalProgress } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { EmptyState } from '@/lib/brand/EmptyState';

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function currency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function MetasPage() {
  const me = useMe();
  const units = me.memberships.map((m) => m.unit);
  const now = new Date();

  const [goals, setGoals] = useState<SalesGoalProgress[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [targetAmount, setTargetAmount] = useState('');
  const [saving, setSaving] = useState(false);

  async function reload() {
    try {
      const { goals } = await api.listSalesGoals(now.getFullYear(), now.getMonth() + 1);
      setGoals(goals);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para consultar metas comerciais.');
      } else {
        setError('Não foi possível carregar as metas.');
      }
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSave(unitId: string) {
    setError(null);
    setSaving(true);
    try {
      await api.upsertSalesGoal({
        unitId,
        year: now.getFullYear(),
        month: now.getMonth() + 1,
        targetAmount: Number(targetAmount) || 0,
      });
      setEditingUnitId(null);
      setTargetAmount('');
      reload();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para definir metas nesta unidade.');
      } else {
        setError('Não foi possível salvar a meta.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Metas de vendas</h1>
          <p>
            Venda de óculos e lentes · {MONTH_NAMES[now.getMonth()]} de {now.getFullYear()}
          </p>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      {goals.length === 0 ? (
        <div className="card">
          <EmptyState illustration="no-data" title="Nenhuma unidade disponível" description="Cadastre uma unidade para começar a definir metas comerciais." />
        </div>
      ) : (
        <div className="grid grid-3">
          {goals.map((g) => {
            const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.achievedAmount / g.targetAmount) * 100)) : 0;
            const unitName = g.unitName || units.find((u) => u.id === g.unitId)?.name || '';
            return (
              <div className="card" key={g.unitId}>
                <div className="card-title">
                  <h3>{unitName}</h3>
                </div>
                {editingUnitId === g.unitId ? (
                  <div className="form-grid">
                    <div className="field" style={{ gridColumn: 'span 2' }}>
                      <label>Meta de venda de óculos e lentes</label>
                      <input
                        type="number"
                        step="0.01"
                        value={targetAmount}
                        onChange={(e) => setTargetAmount(e.target.value)}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'end', flexWrap: 'wrap' }}>
                      <button
                        className="btn btn-primary"
                        style={{ width: 'auto' }}
                        disabled={saving}
                        onClick={() => handleSave(g.unitId)}
                      >
                        Salvar
                      </button>
                      <button
                        className="btn btn-secondary"
                        style={{ width: 'auto' }}
                        onClick={() => setEditingUnitId(null)}
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {g.hasGoal ? (
                      <>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                          <span>{currency(g.achievedAmount)}</span>
                          <span className="muted">meta {currency(g.targetAmount)}</span>
                        </div>
                        <div
                          style={{
                            height: 8,
                            borderRadius: 4,
                            background: 'var(--beige-100, #eee)',
                            marginTop: 8,
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              height: '100%',
                              width: `${pct}%`,
                              background: pct >= 100 ? 'var(--green-900, #0d3b38)' : 'var(--teal-500, #2fa89a)',
                            }}
                          />
                        </div>
                        <small className="muted" style={{ display: 'block', marginTop: 6 }}>
                          {pct}% atingido · consertos e recebimentos antigos não entram
                        </small>
                      </>
                    ) : (
                      <div className="empty-state">Nenhuma meta definida para este mês.</div>
                    )}
                    <button
                      className="btn-link"
                      style={{ marginTop: 8 }}
                      onClick={() => {
                        setEditingUnitId(g.unitId);
                        setTargetAmount(g.targetAmount ? String(g.targetAmount) : '');
                      }}
                    >
                      {g.hasGoal ? 'editar meta' : 'definir meta'}
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
