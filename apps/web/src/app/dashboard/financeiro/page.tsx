'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api, ApiError, type Expense, type Sale, type FinanceSummary } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { EmptyState } from '@/lib/brand/EmptyState';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

const SALE_STATUS_LABEL: Record<string, { label: string; className: string }> = {
  ABERTA: { label: 'Em aberto', className: 'attention' },
  PARCIAL: { label: 'Parcial', className: 'attention' },
  PAGA: { label: 'Paga', className: 'ok' },
  CANCELADA: { label: 'Cancelada', className: 'critical' },
};

function csvEscape(value: string): string {
  if (/[",\n;]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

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

  const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  const [report, setReport] = useState<Sale[] | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportFrom, setReportFrom] = useState(firstDayOfMonth);
  const [reportTo, setReportTo] = useState(today);
  const [reportType, setReportType] = useState<'' | 'VENDA' | 'CONSERTO'>('');
  const [reportSellerId, setReportSellerId] = useState('');
  const [reportUnitId, setReportUnitId] = useState('');
  const [reportSearch, setReportSearch] = useState('');

  async function loadReport() {
    setReportError(null);
    setReportLoading(true);
    try {
      const { sales } = await api.listAllSales({
        from: reportFrom ? new Date(reportFrom).toISOString() : undefined,
        to: reportTo ? new Date(reportTo).toISOString() : undefined,
        type: reportType || undefined,
        sellerId: reportSellerId || undefined,
        unitId: reportUnitId || undefined,
        search: reportSearch.trim() || undefined,
      });
      setReport(sales);
    } catch (err) {
      setReportError(
        err instanceof ApiError && err.status === 403
          ? 'Você não tem permissão para consultar o relatório de vendas.'
          : 'Não foi possível carregar o relatório de vendas.',
      );
    } finally {
      setReportLoading(false);
    }
  }

  useEffect(() => {
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sellers = useMemo(() => {
    const map = new Map<string, string>();
    (report ?? []).forEach((s) => {
      if (s.soldBy) map.set(s.soldBy.id, s.soldBy.name);
    });
    return Array.from(map, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [report]);

  const reportTotal = (report ?? []).reduce((sum, s) => sum + s.total, 0);

  function exportReportCsv() {
    if (!report || report.length === 0) return;
    const rows = [
      ['Data', 'Cliente', 'Itens', 'Vendedor', 'Unidade', 'Tipo', 'Total', 'Pago', 'Status'],
      ...report.map((s) => [
        new Date(s.createdAt).toLocaleDateString('pt-BR'),
        s.customer?.name ?? '—',
        s.items.map((i) => `${i.description} x${i.quantity}`).join(' | '),
        s.soldBy?.name ?? '—',
        units.find((u) => u.id === s.unitId)?.name ?? s.unitId,
        s.type === 'CONSERTO' ? 'Conserto' : 'Venda',
        s.total.toFixed(2).replace('.', ','),
        s.paid.toFixed(2).replace('.', ','),
        SALE_STATUS_LABEL[s.status]?.label ?? s.status,
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => csvEscape(String(c))).join(';')).join('\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio-vendas-${reportFrom || 'inicio'}-a-${reportTo || 'fim'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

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

      <div className="grid grid-3" style={{ marginBottom: 8 }}>
        <div className="card kpi neu">
          <span className="kpi-label">Saldo real do mês</span>
          <div className="kpi-value">{summary ? currency(summary.netThisMonth) : '—'}</div>
          <span className={`trend ${summary && summary.netThisMonth < 0 ? 'danger' : ''}`}>
            {summary ? 'Recebido menos despesas pagas' : ''}
          </span>
        </div>
        <div className="card kpi neu">
          <span className="kpi-label">Recebido no mês</span>
          <div className="kpi-value">{summary ? currency(summary.receivedThisMonth) : '—'}</div>
          <span className="trend">{summary ? `${summary.salesCountThisMonth} venda(s) no período` : ''}</span>
        </div>
        <div className="card kpi neu">
          <span className="kpi-label">Despesas pagas no mês</span>
          <div className="kpi-value">{summary ? currency(summary.expensesPaidThisMonth) : '—'}</div>
        </div>
      </div>

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <div className="card kpi neu">
          <span className="kpi-label">Faturado no mês (bruto)</span>
          <div className="kpi-value">{summary ? currency(summary.revenueThisMonth) : '—'}</div>
          <span className="trend warn">{summary ? 'Inclui vendas ainda não recebidas' : ''}</span>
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

      <div className="card table-card" style={{ marginTop: 16 }}>
        <div className="card-title">
          <h3>Relatório de vendas</h3>
          <span className="muted" style={{ fontSize: 11 }}>
            O que foi vendido, pra quem, quem vendeu e em qual dia
          </span>
        </div>

        <div className="toolbar" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="field" style={{ minWidth: 130 }}>
            <label htmlFor="reportFrom">De</label>
            <input id="reportFrom" type="date" value={reportFrom} onChange={(e) => setReportFrom(e.target.value)} />
          </div>
          <div className="field" style={{ minWidth: 130 }}>
            <label htmlFor="reportTo">Até</label>
            <input id="reportTo" type="date" value={reportTo} onChange={(e) => setReportTo(e.target.value)} />
          </div>
          <div className="field" style={{ minWidth: 140 }}>
            <label htmlFor="reportType">Tipo</label>
            <select id="reportType" value={reportType} onChange={(e) => setReportType(e.target.value as '' | 'VENDA' | 'CONSERTO')}>
              <option value="">Todos</option>
              <option value="VENDA">Venda</option>
              <option value="CONSERTO">Conserto</option>
            </select>
          </div>
          {sellers.length > 0 && (
            <div className="field" style={{ minWidth: 160 }}>
              <label htmlFor="reportSeller">Vendedor</label>
              <select id="reportSeller" value={reportSellerId} onChange={(e) => setReportSellerId(e.target.value)}>
                <option value="">Todos</option>
                {sellers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          {units.length > 1 && (
            <div className="field" style={{ minWidth: 140 }}>
              <label htmlFor="reportUnit">Unidade</label>
              <select id="reportUnit" value={reportUnitId} onChange={(e) => setReportUnitId(e.target.value)}>
                <option value="">Todas</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="field" style={{ flex: 1, minWidth: 160 }}>
            <label htmlFor="reportSearch">Cliente</label>
            <input
              id="reportSearch"
              placeholder="Buscar por nome..."
              value={reportSearch}
              onChange={(e) => setReportSearch(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" style={{ width: 'auto', alignSelf: 'flex-end' }} onClick={loadReport} disabled={reportLoading}>
            {reportLoading ? 'Buscando...' : 'Filtrar'}
          </button>
          <button
            className="btn btn-secondary"
            style={{ width: 'auto', alignSelf: 'flex-end' }}
            onClick={exportReportCsv}
            disabled={!report || report.length === 0}
          >
            Exportar CSV
          </button>
        </div>

        {reportError && <div className="auth-error" style={{ marginTop: 8 }}>{reportError}</div>}

        {report && report.length > 0 && (
          <p className="muted" style={{ fontSize: 12, margin: '8px 0' }}>
            {report.length} venda(s) · total {currency(reportTotal)}
          </p>
        )}

        {report === null ? null : report.length === 0 ? (
          <EmptyState
            illustration="empty-finance"
            title="Nenhuma venda no período"
            description="Ajuste os filtros de data, tipo ou vendedor para ver os resultados."
          />
        ) : (
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Cliente</th>
                  <th>O que vendeu</th>
                  <th>Vendedor</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {report.map((s) => {
                  const statusInfo = SALE_STATUS_LABEL[s.status] ?? { label: s.status, className: 'info' };
                  return (
                    <tr key={s.id}>
                      <td>{new Date(s.createdAt).toLocaleDateString('pt-BR')}</td>
                      <td>
                        {s.customer ? (
                          <Link className="btn-link" href={`/dashboard/clientes/${s.customerId}`}>
                            {s.customer.name}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td style={{ maxWidth: 280 }}>{s.items.map((i) => i.description).join(', ')}</td>
                      <td>{s.soldBy?.name ?? '—'}</td>
                      <td>{currency(s.total)}</td>
                      <td>
                        <span className={`status ${statusInfo.className}`}>{statusInfo.label}</span>
                      </td>
                      <td>
                        <Link className="btn-link" href={`/dashboard/vendas/${s.id}`}>
                          ver
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
