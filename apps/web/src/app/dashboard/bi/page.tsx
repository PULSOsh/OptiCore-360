'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError, type BiDashboard } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { EmptyState } from '@/lib/brand/EmptyState';

const PAYMENT_LABELS: Record<string, string> = {
  DINHEIRO: 'Dinheiro',
  CARTAO_CREDITO: 'Cartão de crédito',
  CARTAO_DEBITO: 'Cartão de débito',
  PIX: 'PIX',
  BOLETO: 'Boleto',
};

const SALE_TYPE_LABELS: Record<string, string> = {
  VENDA: 'Óptica',
  CONSERTO: 'Conserto',
};

const SERVICE_STATUS_LABELS: Record<string, string> = {
  AGUARDANDO_LABORATORIO: 'Aguardando laboratório',
  EM_MONTAGEM: 'Em montagem',
  CONFERENCIA: 'Conferência',
  PRONTO_ENTREGA: 'Pronto para entrega',
  ENTREGUE: 'Entregue',
  CANCELADA: 'Cancelada',
  CONSERTANDO: 'Consertando',
  FINALIZANDO: 'Finalizando',
};

function currency(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function compactCurrency(value: number): string {
  if (Math.abs(value) >= 1000000) return `R$ ${(value / 1000000).toFixed(1)} mi`;
  if (Math.abs(value) >= 1000) return `R$ ${(value / 1000).toFixed(1)} mil`;
  return currency(value);
}

function defaultFrom(): string {
  const date = dateFromInput(defaultTo());
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() - 5);
  return dateInputFromDate(date);
}

function defaultTo(): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const part = (type: 'year' | 'month' | 'day') => parts.find((item) => item.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function formatDate(value: string): string {
  const [year, month, day] = value.slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
}

function percent(value: number | null): string {
  return value === null ? 'Sem meta' : `${value.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}%`;
}

function resultColor(value: number): string {
  return value >= 0 ? 'var(--green-900, #0d3b38)' : 'var(--red-600, #b94a48)';
}

function dateFromInput(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function dateInputFromDate(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

function previousPeriod(from: string, to: string): { from: string; to: string } {
  const start = dateFromInput(from);
  const end = dateFromInput(to);
  const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1);
  const previousTo = addDays(start, -1);
  return { from: dateInputFromDate(addDays(previousTo, -(days - 1))), to: dateInputFromDate(previousTo) };
}

function variation(current: number, previous: number | undefined): number | null {
  if (previous === undefined || previous === null) return null;
  if (previous === 0) return current === 0 ? 0 : 100;
  return ((current - previous) / Math.abs(previous)) * 100;
}

function variationText(value: number | null): string {
  if (value === null) return '';
  if (value === 0) return 'igual ao período anterior';
  return `${value > 0 ? '↑' : '↓'} ${Math.abs(value).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% vs. período anterior`;
}

function csvCell(value: string | number | null): string {
  const raw = typeof value === 'number'
    ? value.toLocaleString('pt-BR', { useGrouping: false, maximumFractionDigits: 2 })
    : String(value ?? '');
  const safe = typeof value === 'string' && /^[\s\u0000-\u001f]*[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function KpiCard({ label, value, detail, tone = 'default', comparison }: { label: string; value: string; detail: string; tone?: 'default' | 'positive' | 'warning'; comparison?: string }) {
  const color = tone === 'positive' ? 'var(--green-900, #0d3b38)' : tone === 'warning' ? 'var(--orange-700, #9a5b12)' : undefined;
  return (
    <div className="card kpi neu">
      <span className="kpi-label">{label}</span>
      <div className="kpi-value" style={{ color }}>{value}</div>
      <span className="trend">{detail}</span>
      {comparison && <small className="muted" style={{ display: 'block', marginTop: 4, color: comparison.startsWith('↓') ? 'var(--red-600, #b94a48)' : 'var(--green-900, #0d3b38)' }}>{comparison}</small>}
    </div>
  );
}

function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  const width = max > 0 ? Math.max(3, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div style={{ height: 7, background: 'var(--beige-100, #eee)', borderRadius: 99, overflow: 'hidden', minWidth: 90 }}>
      <div style={{ height: '100%', width: `${width}%`, background: color, borderRadius: 99 }} />
    </div>
  );
}

export default function BusinessIntelligencePage() {
  const me = useMe();
  const units = useMemo(
    () => Array.from(new Map(me.memberships.filter((membership) => membership.permissions.includes('bi.view')).map((membership) => [membership.unit.id, membership.unit])).values()),
    [me.memberships],
  );
  const [unitId, setUnitId] = useState('');
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [focusDate, setFocusDate] = useState(defaultTo);
  const [dashboard, setDashboard] = useState<BiDashboard | null>(null);
  const [loadedFilters, setLoadedFilters] = useState<{ from: string; to: string; focusDate: string; unitId: string } | null>(null);
  const [previousDashboard, setPreviousDashboard] = useState<BiDashboard | null>(null);
  const [compareEnabled, setCompareEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  async function load(
    filters: { from?: string; to?: string; focusDate?: string; unitId?: string } = { from, to, focusDate, unitId: unitId || undefined },
    shouldCompare = compareEnabled,
  ) {
    const currentRequestId = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const current = await api.getBiDashboard(filters);
      let previousDashboardResult: BiDashboard | null = null;
      if (shouldCompare && filters.from && filters.to) {
        const previous = previousPeriod(filters.from, filters.to);
        previousDashboardResult = await api.getBiDashboard({ ...filters, ...previous });
      }
      if (currentRequestId !== requestId.current) return;
      setDashboard(current);
      setPreviousDashboard(previousDashboardResult);
      setLoadedFilters({ from: filters.from ?? '', to: filters.to ?? '', focusDate: filters.focusDate ?? '', unitId: filters.unitId ?? '' });
    } catch (err) {
      if (currentRequestId !== requestId.current) return;
      setDashboard(null);
      setPreviousDashboard(null);
      setLoadedFilters(null);
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para consultar o Business Intelligence desta unidade.');
      } else {
        setError('Não foi possível carregar os indicadores.');
      }
    } finally {
      if (currentRequestId === requestId.current) setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // A primeira consulta deve usar o período inicial definido acima.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyQuickRange(months: number) {
    const nextTo = defaultTo();
    const start = dateFromInput(nextTo);
    start.setUTCDate(1);
    start.setUTCMonth(start.getUTCMonth() - (months - 1));
    const nextFrom = dateInputFromDate(start);
    setFrom(nextFrom);
    setTo(nextTo);
    load({ from: nextFrom, to: nextTo, focusDate, unitId: unitId || undefined });
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    load({ from, to, focusDate, unitId: unitId || undefined });
  }

  function handleCompareChange(enabled: boolean) {
    setCompareEnabled(enabled);
    if (from && to) load({ from, to, focusDate, unitId: unitId || undefined }, enabled);
  }

  function exportCsv() {
    if (!dashboard || !loadedFilters || filtersChanged || loading) return;
    const rows = [
      ['Loja', 'Faturamento total', 'Base da meta (O&L)', 'Pagamentos brutos', 'Devolucoes registradas', 'Recebido liquido', 'Despesas pagas', 'Compras recebidas', 'Resultado indicativo', 'Ticket medio total', 'Meta (%)'],
      ...dashboard.unitMetrics.map((unit) => [unit.unitName, unit.revenue, unit.goalRevenue, unit.received, unit.refunds, unit.netReceived, unit.expenses, unit.purchases, unit.estimatedResult, unit.averageTicket, unit.achievementPercent]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(';')).join('\n');
    const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `bi-opticore-${loadedFilters.from}-${loadedFilters.to}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const maxTrendValue = Math.max(
    1,
    ...(dashboard?.trend ?? []).flatMap((month) => [month.revenue, month.expenses]),
  );
  const maxUnitRevenue = Math.max(1, ...(dashboard?.unitMetrics ?? []).map((unit) => unit.revenue));
  const maxSellerTotal = Math.max(1, ...(dashboard?.sellers ?? []).map((seller) => seller.total));
  const totalPaymentMix = dashboard?.paymentMix.reduce((sum, item) => sum + item.total, 0) ?? 0;
  const maxSalesTypeTotal = Math.max(1, ...(dashboard?.salesByType ?? []).map((item) => item.total));
  const maxExpenseCategoryTotal = Math.max(1, ...(dashboard?.expenseCategories ?? []).map((item) => item.total));
  const maxProductTotal = Math.max(1, ...(dashboard?.topProducts ?? []).map((item) => item.total));
  const bestDays = (dashboard?.dailyPerformance ?? []).filter((item) => item.opticalSalesCount > 0).sort((a, b) => b.opticalRevenue - a.opticalRevenue).slice(0, 7);
  const maxDailyRevenue = Math.max(1, ...bestDays.map((item) => item.opticalRevenue));
  const maxWeekdayRevenue = Math.max(1, ...(dashboard?.weekdayPerformance ?? []).map((item) => item.opticalRevenue));
  const bestHours = (dashboard?.hourPerformance ?? []).filter((item) => item.opticalSalesCount > 0).sort((a, b) => b.opticalRevenue - a.opticalRevenue).slice(0, 8);
  const maxHourRevenue = Math.max(1, ...bestHours.map((item) => item.opticalRevenue));
  const trendPoints = dashboard?.trend.slice(-12) ?? [];
  const filtersChanged = loadedFilters !== null && (
    loadedFilters.from !== from || loadedFilters.to !== to || loadedFilters.focusDate !== focusDate || loadedFilters.unitId !== unitId
  );
  const revenueVariation = variation(dashboard?.summary.revenue ?? 0, previousDashboard?.summary.revenue);
  const receivedVariation = variation(dashboard?.summary.received ?? 0, previousDashboard?.summary.received);
  const costVariation = variation(dashboard?.summary.expenses ?? 0, previousDashboard?.summary.expenses);
  const resultVariation = variation(dashboard?.summary.estimatedResult ?? 0, previousDashboard?.summary.estimatedResult);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Business Intelligence</h1>
          <p>Decisões da empresa por loja, com vendas, recebimentos, despesas e compras identificadas separadamente.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="status ok">BI por unidade</span>
          <button className="btn btn-secondary" type="button" onClick={exportCsv} disabled={!dashboard || !loadedFilters || filtersChanged || loading} style={{ width: 'auto' }}>Exportar CSV</button>
        </div>
      </div>

      {filtersChanged && <p className="muted" role="status" style={{ margin: '0 0 12px' }}>Filtros alterados. Atualize o BI para liberar a exportação dos dados correspondentes.</p>}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-title">
          <h3>Filtros do painel</h3>
          <span className="muted" style={{ fontSize: 11 }}>Escolha uma loja ou compare as unidades permitidas</span>
        </div>
        <form onSubmit={handleSubmit} className="form-grid">
          <div className="field">
            <label htmlFor="bi-unit">Loja</label>
            <select id="bi-unit" value={unitId} onChange={(event) => setUnitId(event.target.value)}>
              <option value="">Todas as lojas permitidas</option>
              {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="bi-from">De</label>
            <input id="bi-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="bi-to">Até</label>
            <input id="bi-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="bi-focus-date">Dia em destaque</label>
            <input id="bi-focus-date" type="date" value={focusDate} onChange={(event) => setFocusDate(event.target.value)} />
          </div>
          <div style={{ display: 'flex', alignItems: 'end', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: 'auto' }}>
              {loading ? 'Atualizando...' : 'Atualizar BI'}
            </button>
          </div>
        </form>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
          <button className="btn btn-secondary" type="button" onClick={() => applyQuickRange(1)} disabled={loading}>Este mês</button>
          <button className="btn btn-secondary" type="button" onClick={() => applyQuickRange(3)} disabled={loading}>Últimos 3 meses</button>
          <button className="btn btn-secondary" type="button" onClick={() => applyQuickRange(6)} disabled={loading}>Últimos 6 meses</button>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12, marginLeft: 4, minHeight: 40, cursor: 'pointer' }}>
            <input type="checkbox" checked={compareEnabled} onChange={(event) => handleCompareChange(event.target.checked)} />
            Comparar com período anterior
          </label>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      {loading && !dashboard ? (
        <div className="card"><div className="empty-state">Carregando indicadores...</div></div>
      ) : !dashboard ? (
        <div className="card">
          <EmptyState illustration="no-data" title="BI ainda sem dados" description="Cadastre vendas e despesas para começar a acompanhar o desempenho da loja." />
        </div>
      ) : (
        <>
          <div className="card" style={{ marginBottom: 16, padding: '12px 16px' }}>
            <span className="muted" style={{ fontSize: 12 }}>
              Período analisado: <b style={{ color: 'var(--text)' }}>{formatDate(dashboard.period.from)} a {formatDate(dashboard.period.to)}</b>
            </span>
          </div>

          <div className="card" style={{ marginBottom: 16, background: 'linear-gradient(135deg, rgba(47, 143, 130, 0.10), rgba(255,255,255,0.72))' }}>
            <div className="card-title">
              <div><h3>Resumo do dia em destaque</h3><span className="muted" style={{ fontSize: 11 }}>{formatDate(dashboard.today.date)} · altere o dia acima para consultar outra data</span></div>
              {dashboard.today.opticalPeakHour && <span className="status ok">Pico de venda: {dashboard.today.opticalPeakHour.label}</span>}
            </div>
            <div className="grid grid-4">
              <KpiCard label="Vendas de óculos/lentes" value={currency(dashboard.today.opticalRevenue)} detail={`${dashboard.today.opticalSalesCount} venda(s) · base da meta`} />
              <KpiCard label="Faturamento total" value={currency(dashboard.today.revenue)} detail={`${dashboard.today.salesCount} operação(ões) · inclui consertos`} />
              <KpiCard label="Pagamentos no dia" value={currency(dashboard.today.received)} detail="Bruto pela data do lançamento" tone="positive" />
              <KpiCard label="Líquido no dia" value={currency(dashboard.today.netReceived)} detail={`${currency(dashboard.today.refunds)} em devoluções lançadas`} tone="positive" />
              <KpiCard label="OS previstas" value={String(dashboard.today.serviceOrders)} detail={dashboard.today.opticalPeakHour ? `${dashboard.today.opticalPeakHour.opticalSalesCount} venda(s) no melhor horário` : 'Sem pico de venda identificado'} tone="warning" />
            </div>
            <div className="grid grid-2" style={{ marginTop: 12 }}>
              <div>
                <b style={{ fontSize: 12 }}>O que mais saiu em óculos/lentes hoje</b>
                {dashboard.today.opticalTopProducts.length === 0 ? <div className="empty-state" style={{ padding: '12px 0' }}>Nenhuma venda de óculos/lentes no dia.</div> : (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                    {dashboard.today.opticalTopProducts.map((item) => <span className="status info" key={item.description} style={{ fontSize: 11 }}>{item.description} · {item.quantity} un.</span>)}
                  </div>
                )}
              </div>
              <div>
                <b style={{ fontSize: 12 }}>Horários das vendas de óculos/lentes</b>
                <div style={{ display: 'flex', alignItems: 'end', gap: 3, height: 46, marginTop: 8 }} role="img" aria-label="Movimento de vendas de óculos e lentes por horário no dia em destaque">
                  {dashboard.today.byHour.filter((hour) => hour.opticalSalesCount > 0).map((hour) => <div key={hour.hour} title={`${hour.label}: ${currency(hour.opticalRevenue)}`} style={{ flex: 1, minWidth: 8, height: `${Math.max(12, Math.min(100, (hour.opticalRevenue / Math.max(1, dashboard.today.opticalPeakHour?.opticalRevenue ?? hour.opticalRevenue)) * 100))}%`, background: 'var(--teal-500, #2f8f82)', borderRadius: '3px 3px 0 0' }} />)}
                </div>
                <small className="muted" style={{ display: 'block', fontSize: 10, marginTop: 4 }}>A altura representa as vendas ópticas pela hora de registro; passe o cursor para ver o valor.</small>
              </div>
            </div>
          </div>

          <div className="grid grid-4">
            <KpiCard label="Faturamento total do período" value={currency(dashboard.summary.revenue)} detail={`${dashboard.summary.salesCount} operação(ões) pela data da venda · inclui consertos`} comparison={variationText(revenueVariation)} />
            <KpiCard label="Vendas de óculos/lentes" value={currency(dashboard.summary.goalRevenue)} detail="Base da meta pela data da venda" />
            <KpiCard label="Pagamentos registrados" value={currency(dashboard.summary.received)} detail="Bruto pela data do lançamento" tone="positive" comparison={variationText(receivedVariation)} />
            <KpiCard label="Devoluções registradas" value={currency(dashboard.summary.refunds)} detail="Saídas lançadas no período, sem alterar o faturamento" tone="warning" />
            <KpiCard label="Recebido líquido" value={currency(dashboard.summary.netReceived)} detail="Pagamentos menos devoluções registradas" tone="positive" />
            <KpiCard label="Despesas pagas" value={currency(dashboard.summary.expenses)} detail={`Compras recebidas à parte: ${currency(dashboard.summary.purchases)}`} tone="warning" comparison={variationText(costVariation)} />
            <KpiCard
              label="Resultado indicativo"
              value={currency(dashboard.summary.estimatedResult)}
              detail={`Faturamento menos despesas pagas · ticket ${currency(dashboard.summary.averageTicket)}`}
              tone={dashboard.summary.estimatedResult >= 0 ? 'positive' : 'warning'}
              comparison={variationText(resultVariation)}
            />
          </div>

          {dashboard.paymentExceptions.count > 0 && (
            <div className="card" role="status" style={{ marginTop: 12 }}>
              <strong>{currency(dashboard.paymentExceptions.amount)} em pagamentos de operações canceladas</strong>
              <p className="muted" style={{ marginBottom: 0 }}>
                {dashboard.paymentExceptions.count} pagamento(s) bruto(s) estão registrados, mas não no faturamento. Confira as devoluções na conciliação manual.
              </p>
            </div>
          )}

          <div className="grid grid-4" style={{ marginTop: 16 }}>
            <KpiCard label="Margem indicativa" value={dashboard.summary.marginPercent === null ? '—' : `${dashboard.summary.marginPercent.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`} detail="Resultado indicativo ÷ faturamento" tone={dashboard.summary.marginPercent !== null && dashboard.summary.marginPercent >= 0 ? 'positive' : 'warning'} />
            <KpiCard label="A receber" value={currency(dashboard.receivables.total)} detail={`${currency(dashboard.receivables.overdue)} em atraso`} tone="warning" />
            <KpiCard label="Clientes ativos" value={String(dashboard.customers.active)} detail={`${dashboard.customers.new} novo(s) no período`} />
            <KpiCard label="Leads ganhos" value={String(dashboard.leads.won)} detail={`${dashboard.leads.total} lead(s) criados · ${currency(dashboard.leads.wonEstimatedValue)} em oportunidades`} tone="positive" />
          </div>

          <div className="grid grid-2" style={{ marginTop: 16 }}>
            <div className="card">
              <div className="card-title">
                <div>
                  <h3>Faturamento total x despesas pagas</h3>
                  <span className="muted" style={{ fontSize: 11 }}>Comparativo mensal do período escolhido</span>
                </div>
                <div style={{ display: 'flex', gap: 10, fontSize: 10 }}>
                  <span><i style={{ display: 'inline-block', width: 8, height: 8, background: 'var(--teal-500, #2f8f82)', borderRadius: 2 }} /> faturamento total</span>
                  <span><i style={{ display: 'inline-block', width: 8, height: 8, background: 'var(--orange-500, #d59a42)', borderRadius: 2 }} /> despesas pagas</span>
                </div>
              </div>
              {trendPoints.length === 0 ? <div className="empty-state">Sem movimentação no período.</div> : (
                <div role="img" aria-label="Gráfico mensal comparando faturamento e despesas pagas" style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(trendPoints.length, 6)}, minmax(70px, 1fr))`, gap: 10, overflowX: 'auto', paddingTop: 12 }}>
                  {trendPoints.map((month) => {
                    const costs = month.expenses;
                    const revenueHeight = Math.max(4, (month.revenue / maxTrendValue) * 150);
                    const costHeight = Math.max(4, (costs / maxTrendValue) * 150);
                    return (
                      <div key={month.key} style={{ minWidth: 70, textAlign: 'center' }}>
                        <div style={{ height: 156, display: 'flex', alignItems: 'end', justifyContent: 'center', gap: 5, borderBottom: '1px solid var(--border)' }}>
                          <div title={`Faturamento total: ${currency(month.revenue)}`} style={{ width: 19, height: revenueHeight, background: 'var(--teal-500, #2f8f82)', borderRadius: '5px 5px 0 0' }} />
                          <div title={`Despesas pagas: ${currency(costs)}`} style={{ width: 19, height: costHeight, background: 'var(--orange-500, #d59a42)', borderRadius: '5px 5px 0 0' }} />
                        </div>
                        <b style={{ display: 'block', fontSize: 11, marginTop: 7 }}>{month.label}</b>
                        <small className="muted" style={{ fontSize: 10 }}>{compactCurrency(month.revenue)}</small>
                      </div>
                    );
                  })}
                </div>
              )}
              <details style={{ marginTop: 12 }}>
                <summary className="btn-link" style={{ cursor: 'pointer', fontSize: 11 }}>Ver dados da tendência</summary>
                <div className="table-scroll" style={{ marginTop: 8 }}>
                  <table className="table" style={{ fontSize: 11 }}>
                    <thead><tr><th>Mês</th><th>Faturamento</th><th>Base da meta (O&amp;L)</th><th>Pagamentos brutos</th><th>Devoluções</th><th>Recebido líquido</th><th>Despesas pagas</th><th>Compras recebidas</th><th>Resultado indicativo</th></tr></thead>
                    <tbody>{dashboard.trend.map((month) => <tr key={month.key}><td>{month.label}</td><td>{currency(month.revenue)}</td><td>{currency(month.goalRevenue)}</td><td>{currency(month.received)}</td><td>{currency(month.refunds)}</td><td>{currency(month.netReceived)}</td><td>{currency(month.expenses)}</td><td>{currency(month.purchases)}</td><td style={{ color: resultColor(month.estimatedResult) }}>{currency(month.estimatedResult)}</td></tr>)}</tbody>
                  </table>
                </div>
              </details>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14, paddingTop: 10, borderTop: '1px solid var(--border)', fontSize: 12 }}>
                <span>Recebido líquido menos despesas pagas</span>
                <b style={{ color: resultColor(dashboard.summary.cashResult) }}>{currency(dashboard.summary.cashResult)}</b>
              </div>
            </div>

            <div className="card">
              <div className="card-title">
                <div>
                  <h3>Recebimentos por meio</h3>
                  <span className="muted" style={{ fontSize: 11 }}>Pagamentos registrados, sem crediário; confira os cancelamentos sinalizados acima</span>
                </div>
              </div>
              {dashboard.paymentMix.length === 0 ? <div className="empty-state">Nenhum recebimento no período.</div> : (
                <div style={{ display: 'grid', gap: 13, marginTop: 8 }}>
                  {dashboard.paymentMix.map((item) => (
                    <div key={item.method}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, marginBottom: 5 }}>
                        <span>{PAYMENT_LABELS[item.method] ?? item.method}</span>
                        <b>{currency(item.total)} <small className="muted">({totalPaymentMix ? Math.round((item.total / totalPaymentMix) * 100) : 0}%)</small></b>
                      </div>
                      <Bar value={item.total} max={totalPaymentMix} color="var(--teal-500, #2f8f82)" />
                    </div>
                  ))}
                </div>
              )}
              <div className="status info" style={{ marginTop: 18, fontSize: 11 }}>
                Base da meta (óculos e lentes): {currency(dashboard.summary.goalRevenue)} · atingimento {percent(dashboard.summary.achievementPercent)}
              </div>
            </div>
          </div>

          <div className="grid grid-3" style={{ marginTop: 16 }}>
            <div className="card">
              <div className="card-title"><div><h3>Dias com mais vendas de óculos/lentes</h3><span className="muted" style={{ fontSize: 11 }}>Ranking pela data da venda · consertos não entram</span></div></div>
              {bestDays.length === 0 ? <div className="empty-state">Sem vendas de óculos/lentes no período.</div> : (
                <div style={{ display: 'grid', gap: 9 }}>
                  {bestDays.map((day) => <div key={day.date}><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 3 }}><span>{formatDate(day.date)}</span><b>{currency(day.opticalRevenue)}</b></div><Bar value={day.opticalRevenue} max={maxDailyRevenue} color="var(--teal-500, #2f8f82)" /><small className="muted" style={{ fontSize: 10 }}>{day.opticalSalesCount} venda(s) óptica(s) · total do dia {currency(day.revenue)}</small></div>)}
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-title"><div><h3>Melhores dias para vender</h3><span className="muted" style={{ fontSize: 11 }}>Óculos/lentes · volume acumulado no filtro</span></div></div>
              <div style={{ display: 'grid', gap: 8 }}>
                {[...(dashboard.weekdayPerformance ?? [])].sort((a, b) => b.opticalRevenue - a.opticalRevenue).map((day) => <div key={day.weekday}><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 3 }}><span>{day.label}</span><b>{currency(day.opticalRevenue)}</b></div><Bar value={day.opticalRevenue} max={maxWeekdayRevenue} color="var(--green-900, #0d3b38)" /><small className="muted" style={{ fontSize: 10 }}>{day.opticalSalesCount} venda(s) óptica(s)</small></div>)}
              </div>
            </div>

            <div className="card">
              <div className="card-title"><div><h3>Melhores horários de venda</h3><span className="muted" style={{ fontSize: 11 }}>Óculos/lentes · horário real de registro em Fortaleza</span></div></div>
              {bestHours.length === 0 ? <div className="empty-state">Ainda não há horários suficientes.</div> : (
                <div style={{ display: 'grid', gap: 9 }}>
                  {bestHours.map((hour, index) => <div key={hour.hour}><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 3 }}><span><b>{index + 1}º</b> · {hour.label}</span><b>{currency(hour.opticalRevenue)}</b></div><Bar value={hour.opticalRevenue} max={maxHourRevenue} color="var(--orange-500, #d59a42)" /><small className="muted" style={{ fontSize: 10 }}>{hour.opticalSalesCount} venda(s) óptica(s)</small></div>)}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-3" style={{ marginTop: 16 }}>
            <div className="card">
              <div className="card-title"><h3>Composição das operações</h3></div>
              {dashboard.salesByType.length === 0 ? <div className="empty-state">Nenhuma operação no período.</div> : (
                <div style={{ display: 'grid', gap: 13 }}>
                  {dashboard.salesByType.map((item) => (
                    <div key={item.type}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, marginBottom: 5 }}>
                        <span>{SALE_TYPE_LABELS[item.type] ?? item.type}</span><b>{currency(item.total)}</b>
                      </div>
                      <Bar value={item.total} max={maxSalesTypeTotal} color={item.type === 'CONSERTO' ? 'var(--orange-500, #d59a42)' : 'var(--teal-500, #2f8f82)'} />
                      <small className="muted" style={{ fontSize: 10 }}>{item.salesCount} operação(ões)</small>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-title"><h3>Despesas por categoria</h3></div>
              {dashboard.expenseCategories.length === 0 ? <div className="empty-state">Nenhuma despesa paga no período.</div> : (
                <div style={{ display: 'grid', gap: 11 }}>
                  {dashboard.expenseCategories.slice(0, 6).map((item) => (
                    <div key={item.category}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11, marginBottom: 4 }}><span>{item.category}</span><b>{currency(item.total)}</b></div>
                      <Bar value={item.total} max={maxExpenseCategoryTotal} color="var(--orange-500, #d59a42)" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-title"><h3>Operação e estoque</h3></div>
              <div className="list-row"><span className="rank-num">OS</span><div><b style={{ fontSize: 12 }}>Ordens no período</b><small className="muted" style={{ display: 'block' }}>{dashboard.summary.serviceOrders} ordem(ns) aberta(s)</small></div><strong>{dashboard.summary.serviceOrders}</strong></div>
              <div className="list-row"><span className="rank-num">ES</span><div><b style={{ fontSize: 12 }}>Estoque baixo</b><small className="muted" style={{ display: 'block' }}>Itens com até 3 unidades</small></div><strong style={{ color: dashboard.summary.stockAlerts > 0 ? 'var(--orange-700, #9a5b12)' : undefined }}>{dashboard.summary.stockAlerts}</strong></div>
              {dashboard.serviceOrderStatuses.length > 0 && <small className="muted" style={{ display: 'block', marginTop: 8 }}>Status mais frequente: {SERVICE_STATUS_LABELS[dashboard.serviceOrderStatuses[0].status] ?? dashboard.serviceOrderStatuses[0].status} ({dashboard.serviceOrderStatuses[0].total})</small>}
            </div>
          </div>

          <div className="grid grid-2" style={{ marginTop: 16 }}>
            <div className="card">
              <div className="card-title"><div><h3>Recebíveis e risco</h3><span className="muted" style={{ fontSize: 11 }}>Saldo em aberto de operações pendentes</span></div></div>
              <div className="grid grid-2" style={{ gap: 8 }}>
                <div className="status danger" style={{ padding: 10, fontSize: 11 }}><b>Em atraso</b><strong style={{ display: 'block', fontSize: 16, marginTop: 4 }}>{currency(dashboard.receivables.overdue)}</strong></div>
                <div className="status warn" style={{ padding: 10, fontSize: 11 }}><b>Próximos 7 dias</b><strong style={{ display: 'block', fontSize: 16, marginTop: 4 }}>{currency(dashboard.receivables.dueIn7Days)}</strong></div>
              </div>
              {dashboard.receivables.items.length === 0 ? <div className="empty-state" style={{ paddingBottom: 4 }}>Nenhuma operação em aberto.</div> : (
                <div className="table-scroll" style={{ marginTop: 10 }}>
                  <table className="table" style={{ fontSize: 11 }}>
                    <thead><tr><th>Cliente</th><th>Loja</th><th>Vencimento</th><th>Saldo</th></tr></thead>
                    <tbody>{dashboard.receivables.items.slice(0, 6).map((item, index) => <tr key={`${item.customerName}-${item.saleDate}-${index}`}><td>{item.customerName}</td><td>{item.unitName}</td><td>{item.dueDate ? formatDate(item.dueDate) : 'Sem data'}</td><td style={{ color: item.daysUntilDue !== null && item.daysUntilDue < 0 ? 'var(--red-600, #b94a48)' : undefined, fontWeight: 700 }}>{currency(item.balance)}</td></tr>)}</tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-title"><div><h3>Alertas de estoque</h3><span className="muted" style={{ fontSize: 11 }}>Lentes com até 3 unidades disponíveis</span></div></div>
              {dashboard.lowStock.length === 0 ? <div className="empty-state">Nenhum alerta de estoque nas lojas filtradas.</div> : (
                <div style={{ display: 'grid', gap: 8 }}>
                  {dashboard.lowStock.slice(0, 8).map((item, index) => <div className="list-row" key={`${item.unitId}-${item.label}-${index}`} style={{ padding: '8px 0' }}><span className="rank-num" style={{ color: item.quantity === 0 ? 'var(--red-600, #b94a48)' : undefined }}>{item.quantity}</span><div><b style={{ fontSize: 12 }}>{item.label}</b><small className="muted" style={{ display: 'block' }}>{item.unitName}</small></div><span className="status warn" style={{ fontSize: 10 }}>{item.quantity === 0 ? 'zerado' : 'baixo'}</span></div>)}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-2" style={{ marginTop: 16 }}>
            <div className="card">
              <div className="card-title"><div><h3>Itens e serviços por faturamento</h3><span className="muted" style={{ fontSize: 11 }}>Todas as origens pela data da venda</span></div></div>
              {dashboard.topProducts.length === 0 ? <div className="empty-state">Nenhum item ou serviço no período.</div> : (
                <div style={{ display: 'grid', gap: 11 }}>
                  {dashboard.topProducts.slice(0, 6).map((item, index) => (
                    <div key={item.description} style={{ display: 'grid', gridTemplateColumns: '24px 1fr auto', gap: 8, alignItems: 'center' }}>
                      <span className="rank-num">{index + 1}</span>
                      <div><b style={{ fontSize: 12 }}>{item.description}</b><Bar value={item.total} max={maxProductTotal} color="var(--teal-500, #2f8f82)" /><small className="muted" style={{ fontSize: 10 }}>{item.quantity} unidade(s)</small></div>
                      <span style={{ fontSize: 12, fontWeight: 700 }}>{currency(item.total)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-title"><h3>Clientes e oportunidades</h3></div>
              <div className="list-row"><span className="rank-num">CL</span><div><b style={{ fontSize: 12 }}>Clientes ativos</b><small className="muted" style={{ display: 'block' }}>{dashboard.customers.existing} já eram clientes antes do período</small></div><strong>{dashboard.customers.active}</strong></div>
              <div className="list-row"><span className="rank-num">NL</span><div><b style={{ fontSize: 12 }}>Novos clientes</b><small className="muted" style={{ display: 'block' }}>Cadastros feitos no período</small></div><strong>{dashboard.customers.new}</strong></div>
              <div className="list-row"><span className="rank-num">LD</span><div><b style={{ fontSize: 12 }}>Conversão de leads</b><small className="muted" style={{ display: 'block' }}>{dashboard.leads.won} ganhos de {dashboard.leads.total} criados</small></div><strong>{dashboard.leads.total ? `${Math.round((dashboard.leads.won / dashboard.leads.total) * 100)}%` : '—'}</strong></div>
              <div className="status info" style={{ marginTop: 10, fontSize: 11 }}>Valor estimado ganho: {currency(dashboard.leads.wonEstimatedValue)}</div>
            </div>
          </div>

          <div className="card table-card" style={{ marginTop: 16 }}>
            <div className="card-title">
              <div>
                <h3>Desempenho por loja</h3>
                <span className="muted" style={{ fontSize: 11 }}>Cada unidade permanece isolada conforme as permissões do usuário</span>
              </div>
            </div>
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr><th>Loja</th><th>Faturamento total</th><th>Base da meta (O&amp;L)</th><th>Pagamentos brutos</th><th>Devoluções</th><th>Recebido líquido</th><th>Despesas pagas</th><th>Compras recebidas</th><th>Resultado indicativo</th><th>Ticket médio total</th><th>Meta</th></tr>
                </thead>
                <tbody>
                  {dashboard.unitMetrics.map((unit) => (
                    <tr key={unit.unitId}>
                      <td><b>{unit.unitName}</b><small className="muted" style={{ display: 'block' }}>{unit.salesCount} operação(ões) · {unit.newCustomers} cliente(s) novo(s)</small><small className="muted" style={{ display: 'block' }}>{unit.serviceOrders} OS · {unit.stockAlerts} alerta(s) de estoque</small></td>
                      <td><div style={{ minWidth: 120 }}><b>{currency(unit.revenue)}</b><Bar value={unit.revenue} max={maxUnitRevenue} color="var(--teal-500, #2f8f82)" /></div></td>
                      <td>{currency(unit.goalRevenue)}</td>
                      <td>{currency(unit.received)}</td>
                      <td>{currency(unit.refunds)}</td>
                      <td>{currency(unit.netReceived)}</td>
                      <td>{currency(unit.expenses)}</td>
                      <td>{currency(unit.purchases)}</td>
                      <td style={{ color: resultColor(unit.estimatedResult), fontWeight: 800 }}>{currency(unit.estimatedResult)}</td>
                      <td>{currency(unit.averageTicket)}</td>
                      <td>{percent(unit.achievementPercent)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-2" style={{ marginTop: 16 }}>
            <div className="card">
              <div className="card-title"><h3>Operações por vendedor</h3></div>
              {dashboard.sellers.length === 0 ? <div className="empty-state">Nenhuma operação no período.</div> : (
                <div style={{ display: 'grid', gap: 11 }}>
                  {dashboard.sellers.map((seller, index) => (
                    <div key={seller.userId ?? 'unassigned'} style={{ display: 'grid', gridTemplateColumns: '24px 1fr auto', gap: 8, alignItems: 'center' }}>
                      <span className="rank-num">{index + 1}</span>
                      <div><b style={{ fontSize: 12 }}>{seller.userName}</b><Bar value={seller.total} max={maxSellerTotal} color="var(--teal-500, #2f8f82)" /></div>
                      <span style={{ fontSize: 12, fontWeight: 700 }}>{currency(seller.total)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="card">
              <div className="card-title"><h3>Pontos de atenção</h3></div>
              <div className="list-row"><span className="rank-num">R$</span><div><b style={{ fontSize: 12 }}>Despesas pendentes</b><small className="muted" style={{ display: 'block' }}>Todas as unidades filtradas</small></div><strong>{currency(dashboard.summary.pendingExpenses)}</strong></div>
              <div className="list-row"><span className="rank-num">%</span><div><b style={{ fontSize: 12 }}>Atingimento da meta</b><small className="muted" style={{ display: 'block' }}>Óculos e lentes no período</small></div><strong>{percent(dashboard.summary.achievementPercent)}</strong></div>
              <div className="status warn" style={{ marginTop: 12, fontSize: 11 }}>O resultado é estimado e não substitui uma DRE contábil.</div>
            </div>
          </div>

          <div className="card" style={{ marginTop: 16, background: 'rgba(47, 143, 130, 0.06)' }}>
            <b style={{ fontSize: 12 }}>Como ler este BI</b>
            <p className="muted" style={{ fontSize: 11, margin: '6px 0 0' }}>{dashboard.dataQuality.note} Faturamento total e base da meta usam a data da venda. A base da meta e os rankings de vendas consideram somente óculos e lentes; consertos ficam separados. Pagamentos, devoluções, despesas pagas e compras recebidas usam a data em que foram registrados. Conciliação é manual, não bancária.</p>
          </div>
        </>
      )}
    </>
  );
}
