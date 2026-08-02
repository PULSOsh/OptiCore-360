'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiError, type Expense, type Sale, type FinanceSummary } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { EmptyState } from '@/lib/brand/EmptyState';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

const EXPENSE_STATUS: Record<string, { label: string; className: string }> = {
  PENDENTE: { label: 'Pendente', className: 'attention' },
  PAGO: { label: 'Pago', className: 'ok' },
  ATRASADO: { label: 'Atrasado', className: 'critical' },
  CANCELADO: { label: 'Cancelado', className: 'critical' },
};

function currency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function FinanceiroPage() {
  const me = useMe();
  const units = me.memberships.map((m) => m.unit);

  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [receivables, setReceivables] = useState<Sale[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showNewExpense, setShowNewExpense] = useState(false);

  const [unitId, setUnitId] = useState(units[0]?.id ?? '');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [saving, setSaving] = useState(false);

  async function reload() {
    try {
      const [summaryRes, receivablesRes, expensesRes] = await Promise.all([
        api.getFinanceSummary(),
        api.listReceivables(),
        api.listExpenses(),
      ]);
      setSummary(summaryRes);
      setReceivables(receivablesRes.receivables);
      setExpenses(expensesRes.expenses);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para consultar dados financeiros.');
      } else {
        setError('Não foi possível carregar os dados financeiros.');
      }
    }
  }

  useEffect(() => {
    reload();
  }, []);

  async function handleCreateExpense(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await api.createExpense({
        unitId,
        description,
        category: category || undefined,
        amount: Number(amount) || 0,
        dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
      });
      setShowNewExpense(false);
      setDescription('');
      setCategory('');
      setAmount('');
      setDueDate('');
      reload();
    } catch {
      setError('Não foi possível registrar a despesa.');
    } finally {
      setSaving(false);
    }
  }

  async function handleMarkPaid(id: string) {
    setError(null);
    try {
      await api.updateExpenseStatus(id, 'PAGO');
      reload();
    } catch {
      setError('Não foi possível atualizar a despesa.');
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Financeiro</h1>
          <p>Contas a pagar, a receber e resumo do período</p>
        </div>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => setShowNewExpense((v) => !v)}>
            {showNewExpense ? (
              'Cancelar'
            ) : (
              <>
                <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova despesa
              </>
            )}
          </button>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <div className="card kpi neu">
          <span className="kpi-label">Faturamento do mês</span>
          <div className="kpi-value">{summary ? currency(summary.revenueThisMonth) : '—'}</div>
          <span className="trend">{summary ? `${summary.salesCountThisMonth} venda(s)` : ''}</span>
        </div>
        <div className="card kpi neu">
          <span className="kpi-label">A receber (em aberto)</span>
          <div className="kpi-value">{summary ? currency(summary.receivableOutstanding) : '—'}</div>
        </div>
        <div className="card kpi neu">
          <span className="kpi-label">A pagar (pendente)</span>
          <div className="kpi-value">{summary ? currency(summary.payablePending) : '—'}</div>
        </div>
      </div>

      {showNewExpense && (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={handleCreateExpense}>
          <div className="form-grid">
            {units.length > 1 && (
              <div className="field">
                <label htmlFor="unit">Unidade</label>
                <select id="unit" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="field" style={{ gridColumn: 'span 2' }}>
              <label htmlFor="description">Descrição</label>
              <input id="description" required value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="category">Categoria</label>
              <input id="category" value={category} onChange={(e) => setCategory(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="amount">Valor</label>
              <input
                id="amount"
                type="number"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="dueDate">Vencimento</label>
              <input id="dueDate" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>
          <div className="actions" style={{ marginLeft: 0, marginTop: 16 }}>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar despesa'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-2">
        <div className="card table-card">
          <div className="card-title">
            <h3>Contas a receber</h3>
          </div>
          {receivables.length === 0 ? (
            <EmptyState illustration="empty-finance" title="Nenhuma conta em aberto" description="Vendas com saldo pendente aparecerão aqui." />
          ) : (
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>Cliente</th>
                    <th>Saldo</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {receivables.map((r) => (
                    <tr key={r.id}>
                      <td>{r.customer?.name ?? '—'}</td>
                      <td>{currency(r.balance)}</td>
                      <td>
                        <Link className="btn-link" href={`/dashboard/clientes/${r.customerId}`}>
                          ver cliente
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card table-card">
          <div className="card-title">
            <h3>Contas a pagar</h3>
          </div>
          {expenses.length === 0 ? (
            <EmptyState
              illustration="empty-finance"
              title="Nenhuma despesa registrada"
              description="Registre contas a pagar para acompanhar o fluxo de caixa."
              action={
                <button className="btn btn-secondary" style={{ width: 'auto' }} onClick={() => setShowNewExpense(true)}>
                  <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova despesa
                </button>
              }
            />
          ) : (
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>Descrição</th>
                    <th>Valor</th>
                    <th>Vencimento</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((e) => {
                    const statusInfo = EXPENSE_STATUS[e.status] ?? { label: e.status, className: 'info' };
                    return (
                      <tr key={e.id}>
                        <td>{e.description}</td>
                        <td>{currency(Number(e.amount))}</td>
                        <td>{e.dueDate ? new Date(e.dueDate).toLocaleDateString('pt-BR') : '—'}</td>
                        <td>
                          <span className={`status ${statusInfo.className}`}>{statusInfo.label}</span>
                        </td>
                        <td>
                          {e.status === 'PENDENTE' && (
                            <button className="btn-link" onClick={() => handleMarkPaid(e.id)}>
                              marcar pago
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
