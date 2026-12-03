'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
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

function csvEscape(value: string, protectFormula = true): string {
  const safe = protectFormula && /^[\s\u0000-\u001f]*[=+\-@]/.test(value) ? `'${value}` : value;
  if (/[",\r\n;]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

type ReportFilters = { from: string; to: string; type: '' | 'VENDA' | 'CONSERTO'; sellerId: string; unitId: string; search: string };

const EXPENSE_STATUS: Record<string, { label: string; className: string }> = {
  PENDENTE: { label: 'Pendente', className: 'attention' },
  PAGO: { label: 'Pago', className: 'ok' },
  ATRASADO: { label: 'Atrasado', className: 'critical' },
  CANCELADO: { label: 'Cancelado', className: 'critical' },
};

function currency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

const businessDateFormatter = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza' });

function formatBusinessDate(value: string): string {
  return businessDateFormatter.format(new Date(value));
}

function businessToday(): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const value = (part: 'year' | 'month' | 'day') => parts.find((item) => item.type === part)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

export default function FinanceiroPage() {
  const me = useMe();
  const units = me.memberships.map((m) => m.unit);
  const financeUnits = me.memberships.filter((m) => m.permissions.includes('financial.view')).map((m) => m.unit);
  const expenseUnits = me.memberships.filter((m) => m.permissions.includes('financial.manage')).map((m) => m.unit);
  const reportUnits = me.memberships.filter((m) => m.permissions.includes('sale.view')).map((m) => m.unit);

  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const summaryRequest = useRef(0);
  const [receivables, setReceivables] = useState<Sale[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showNewExpense, setShowNewExpense] = useState(false);
  const [summaryMonth, setSummaryMonth] = useState(() => businessToday().slice(0, 7));
  const [summaryUnitId, setSummaryUnitId] = useState('');

  const [unitId, setUnitId] = useState(expenseUnits[0]?.id ?? '');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [saving, setSaving] = useState(false);

  const today = businessToday();
  const firstDayOfMonth = `${today.slice(0, 7)}-01`;
  const [report, setReport] = useState<Sale[] | null>(null);
  const [reportCount, setReportCount] = useState<number | null>(null);
  const [loadedReportFilters, setLoadedReportFilters] = useState<ReportFilters | null>(null);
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
    const filters: ReportFilters = {
      from: reportFrom, to: reportTo, type: reportType, sellerId: reportSellerId,
      unitId: reportUnitId, search: reportSearch.trim(),
    };
    try {
      const { sales, totalCount } = await api.listAllSales({
        from: filters.from || undefined,
        to: filters.to || undefined,
        type: filters.type || undefined,
        sellerId: filters.sellerId || undefined,
        unitId: filters.unitId || undefined,
        search: filters.search || undefined,
      });
      setReport(sales);
      setReportCount(totalCount);
      setLoadedReportFilters(filters);
    } catch (err) {
      setReportError(
        err instanceof ApiError && err.status === 403
          ? 'Você não tem permissão para consultar o relatório de operações.'
          : 'Não foi possível carregar o relatório de operações.',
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

  const reportTotal = (report ?? []).filter((sale) => sale.status !== 'CANCELADA').reduce((sum, sale) => sum + sale.total, 0);
  const reportTruncated = report !== null && reportCount !== null && reportCount > report.length;
  const reportFiltersChanged = loadedReportFilters !== null && (
    loadedReportFilters.from !== reportFrom || loadedReportFilters.to !== reportTo || loadedReportFilters.type !== reportType ||
    loadedReportFilters.sellerId !== reportSellerId || loadedReportFilters.unitId !== reportUnitId ||
    loadedReportFilters.search !== reportSearch.trim()
  );
  const visibleReceivables = summaryUnitId ? receivables.filter((sale) => sale.unitId === summaryUnitId) : receivables;
  const visibleExpenses = summaryUnitId ? expenses.filter((expense) => expense.unitId === summaryUnitId) : expenses;

  function exportReportCsv() {
    if (!report || report.length === 0 || reportFiltersChanged) return;
    const rows = [
      ['Data', 'Cliente', 'Itens', 'Vendedor', 'Unidade', 'Tipo', 'Total', 'Pago', 'Status'],
      ...report.map((s) => [
        formatBusinessDate(s.saleDate),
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
    const csv = rows.map((r) => r.map((c, index) => csvEscape(String(c), index !== 6 && index !== 7)).join(';')).join('\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio-operacoes-${loadedReportFilters?.from || 'inicio'}-a-${loadedReportFilters?.to || 'fim'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function reload() {
    const request = ++summaryRequest.current;
    setSummary(null);
    setError(null);
    try {
      const [summaryRes, receivablesRes, expensesRes] = await Promise.all([
        api.getFinanceSummary({ month: summaryMonth, unitId: summaryUnitId || undefined }),
        api.listReceivables(),
        api.listExpenses(),
      ]);
      if (summaryRequest.current === request) {
        setSummary(summaryRes);
        setReceivables(receivablesRes.receivables);
        setExpenses(expensesRes.expenses);
      }
    } catch (err) {
      if (summaryRequest.current === request) {
        if (err instanceof ApiError && err.status === 403) {
          setError('Você não tem permissão para consultar dados financeiros.');
        } else {
          setError('Não foi possível carregar os dados financeiros.');
        }
      }
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summaryMonth, summaryUnitId]);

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
          {financeUnits.length > 0 && (
            <Link className="btn btn-secondary" href="/dashboard/financeiro/conciliacao">
              <OptiCoreIcon name="receipt" size={16} aria-hidden="true" /> Conciliação manual
            </Link>
          )}
          {expenseUnits.length > 0 && <button className="btn btn-primary" onClick={() => setShowNewExpense((v) => !v)}>
            {showNewExpense ? (
              'Cancelar'
            ) : (
              <>
                <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova despesa
              </>
            )}
          </button>}
        </div>
      </div>

      {error && <div className="auth-error" role="alert" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="toolbar" style={{ alignItems: 'end', flexWrap: 'wrap', gap: 12 }}>
          <div className="field" style={{ minWidth: 160 }}>
            <label htmlFor="finance-month">Mês da apuração</label>
            <input id="finance-month" type="month" value={summaryMonth} onChange={(event) => setSummaryMonth(event.target.value)} />
          </div>
          {financeUnits.length > 1 && (
            <div className="field" style={{ minWidth: 190 }}>
              <label htmlFor="finance-unit">Unidade</label>
              <select id="finance-unit" value={summaryUnitId} onChange={(event) => setSummaryUnitId(event.target.value)}>
                <option value="">Todas as unidades permitidas</option>
                {financeUnits.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
              </select>
            </div>
          )}
          <p className="muted" style={{ margin: 0, flex: 1, minWidth: 220 }}>
            Faturado pela data da venda; recebido pela data do pagamento. São apurações diferentes.
          </p>
        </div>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 8 }}>
        <div className="card kpi neu">
          <span className="kpi-label">Saldo registrado no período</span>
          <div className="kpi-value">{summary ? currency(summary.netThisMonth) : '—'}</div>
          <span className={`trend ${summary && summary.netThisMonth < 0 ? 'danger' : ''}`}>
            {summary ? 'Recebido líquido menos despesas pagas; não é saldo bancário' : ''}
          </span>
        </div>
        <div className="card kpi neu">
          <span className="kpi-label">Pagamentos originais registrados</span>
          <div className="kpi-value">{summary ? currency(summary.receivedThisMonth) : '—'}</div>
          <span className="trend">{summary ? 'Pela data do pagamento; a receita da venda permanece' : ''}</span>
        </div>
        <div className="card kpi neu">
          <span className="kpi-label">Devoluções registradas</span>
          <div className="kpi-value">{summary ? currency(summary.refundsThisMonth) : '—'}</div>
          <span className="trend">{summary ? 'Devoluções já feitas fora do sistema, lançadas neste mês' : ''}</span>
        </div>
        <div className="card kpi neu">
          <span className="kpi-label">Recebido líquido registrado</span>
          <div className="kpi-value">{summary ? currency(summary.netReceivedThisMonth) : '—'}</div>
          <span className="trend">{summary ? `Pagamentos menos devoluções; despesas pagas ${currency(summary.expensesPaidThisMonth)}` : ''}</span>
        </div>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <div className="card kpi neu">
          <span className="kpi-label">Faturamento total do período</span>
          <div className="kpi-value">{summary ? currency(summary.revenueThisMonth) : '—'}</div>
          <span className="trend warn">{summary ? 'Vendas + consertos pela data da venda' : ''}</span>
        </div>
        <div className="card kpi neu">
          <span className="kpi-label">Venda de óculos/lentes</span>
          <div className="kpi-value">{summary ? currency(summary.byType.VENDA.revenue) : '—'}</div>
          <span className="trend">{summary ? `${summary.byType.VENDA.salesCount} venda(s) · base da meta` : ''}</span>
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

      <section className="card finance-origin-section" aria-labelledby="finance-origin-title">
        <div className="card-title finance-origin-heading">
          <div>
            <h3 id="finance-origin-title">Faturamento e recebimentos por origem</h3>
            <span className="muted">Separado pela data da venda: óculos/lentes e consertos.</span>
          </div>
          <span className="finance-origin-total">Total {summary ? currency(summary.revenueThisMonth) : '—'}</span>
        </div>
        <div className="finance-origin-grid">
          <div className="finance-origin-card optical">
            <div className="finance-origin-card-head">
              <span className="finance-origin-icon"><OptiCoreIcon name="lens" size={16} aria-hidden="true" /></span>
              <div><strong>Óculos e lentes</strong><small>{summary ? `${summary.byType.VENDA.salesCount} venda(s)` : 'Carregando...'}</small></div>
            </div>
            <div className="finance-origin-values">
              <div><span>Faturado</span><b>{summary ? currency(summary.byType.VENDA.revenue) : '—'}</b></div>
              <div><span>Pagamentos originais</span><b>{summary ? currency(summary.byType.VENDA.received) : '—'}</b></div>
              <div><span>Devoluções registradas</span><b>{summary ? currency(summary.byType.VENDA.refunded) : '—'}</b></div>
              <div><span>Recebido líquido</span><b>{summary ? currency(summary.byType.VENDA.received - summary.byType.VENDA.refunded) : '—'}</b></div>
              <div><span>Da competência</span><b>{summary ? currency(summary.byType.VENDA.receivedFromPeriod) : '—'}</b></div>
              <div><span>De vendas de outros meses</span><b>{summary ? currency(summary.byType.VENDA.receivedFromOtherPeriods) : '—'}</b></div>
              {summary && summary.byType.VENDA.receivedFromCancelled > 0 && <div><span>Pagamentos de vendas canceladas</span><b>{currency(summary.byType.VENDA.receivedFromCancelled)}</b></div>}
            </div>
          </div>
          <div className="finance-origin-card repair">
            <div className="finance-origin-card-head">
              <span className="finance-origin-icon"><OptiCoreIcon name="repair" size={16} aria-hidden="true" /></span>
              <div><strong>Consertos</strong><small>{summary ? `${summary.byType.CONSERTO.salesCount} conserto(s)` : 'Carregando...'}</small></div>
            </div>
            <div className="finance-origin-values">
              <div><span>Faturado</span><b>{summary ? currency(summary.byType.CONSERTO.revenue) : '—'}</b></div>
              <div><span>Pagamentos originais</span><b>{summary ? currency(summary.byType.CONSERTO.received) : '—'}</b></div>
              <div><span>Devoluções registradas</span><b>{summary ? currency(summary.byType.CONSERTO.refunded) : '—'}</b></div>
              <div><span>Recebido líquido</span><b>{summary ? currency(summary.byType.CONSERTO.received - summary.byType.CONSERTO.refunded) : '—'}</b></div>
              <div><span>Da competência</span><b>{summary ? currency(summary.byType.CONSERTO.receivedFromPeriod) : '—'}</b></div>
              <div><span>De consertos de outros meses</span><b>{summary ? currency(summary.byType.CONSERTO.receivedFromOtherPeriods) : '—'}</b></div>
              {summary && summary.byType.CONSERTO.receivedFromCancelled > 0 && <div><span>Pagamentos de consertos cancelados</span><b>{currency(summary.byType.CONSERTO.receivedFromCancelled)}</b></div>}
            </div>
          </div>
        </div>
      </section>

      {summary && summary.paymentExceptions.count > 0 && (
        <div className="card" role="status" style={{ marginTop: 12, marginBottom: 16 }}>
          <strong>Pagamentos originais em operações canceladas: {currency(summary.paymentExceptions.amount)}</strong>
          <p className="muted" style={{ marginBottom: 0 }}>
            {summary.paymentExceptions.count} lançamento(s) originais permanecem no histórico. Devoluções e conferências manuais são registradas separadamente; consulte a <Link href="/dashboard/financeiro/conciliacao">conciliação manual</Link> para ver o que ainda está pendente.
          </p>
        </div>
      )}

      {showNewExpense && (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={handleCreateExpense}>
          <div className="form-grid">
            {expenseUnits.length > 1 && (
              <div className="field">
                <label htmlFor="unit">Unidade</label>
                <select id="unit" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                  {expenseUnits.map((u) => (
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
          {visibleReceivables.length === 0 ? (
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
                  {visibleReceivables.map((r) => (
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
          {visibleExpenses.length === 0 ? (
            <EmptyState
              illustration="empty-finance"
              title="Nenhuma despesa registrada"
              description="Registre contas a pagar para acompanhar o fluxo de caixa."
              action={expenseUnits.length > 0 ? (
                <button className="btn btn-secondary" style={{ width: 'auto' }} onClick={() => setShowNewExpense(true)}>
                  <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova despesa
                </button>
              ) : undefined}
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
                  {visibleExpenses.map((e) => {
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
          <h3>Relatório de operações</h3>
          <span className="muted" style={{ fontSize: 11 }}>
            Vendas de óculos/lentes e consertos, pela data da venda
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
          {reportUnits.length > 1 && (
            <div className="field" style={{ minWidth: 140 }}>
              <label htmlFor="reportUnit">Unidade</label>
              <select id="reportUnit" value={reportUnitId} onChange={(e) => setReportUnitId(e.target.value)}>
                <option value="">Todas</option>
                {reportUnits.map((u) => (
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
            disabled={!report || report.length === 0 || reportFiltersChanged}
          >
            {reportTruncated ? 'Exportar CSV (visíveis)' : 'Exportar CSV'}
          </button>
        </div>

        {reportError && <div className="auth-error" style={{ marginTop: 8 }}>{reportError}</div>}

        {reportFiltersChanged && <p className="muted" role="status" style={{ margin: '8px 0' }}>Filtros alterados. Clique em Filtrar para atualizar a lista e liberar o CSV.</p>}

        {report && report.length > 0 && (
          <p className="muted" style={{ fontSize: 12, margin: '8px 0' }}>
            {reportCount ?? report.length} operação(ões) encontrada(s) · {reportTruncated ? `subtotal das ${report.length} exibidas` : 'total sem canceladas'} {currency(reportTotal)}
          </p>
        )}

        {reportTruncated && (
          <div className="auth-error" role="status" style={{ marginBottom: 12 }}>
            A lista mostra apenas as primeiras {report.length} operações. Refine as datas ou filtros para conferir o período completo; o CSV exporta somente as linhas exibidas.
          </div>
        )}

        {report === null ? null : report.length === 0 ? (
          <EmptyState
            illustration="empty-finance"
            title="Nenhuma operação no período"
            description="Ajuste os filtros de data, tipo ou vendedor para ver vendas e consertos."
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
                      <td>{formatBusinessDate(s.saleDate)}</td>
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
