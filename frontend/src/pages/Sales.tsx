import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  ChevronRight,
  Filter,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Search,
  TrendingUp,
  Trash2,
  WalletCards,
  Receipt as ReceiptIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';

import { ReportButton } from '../reports/ReportButton';
import { FloatingNotice } from '../components/FloatingNotice';
import { EmptyState, MetricCard, PageHeader, SurfaceCard, CardSkeleton, ListSkeleton } from '../components/PageChrome';
import { deleteSale, listSales, updateSaleStatus } from '../services/salesApi';
import { SALE_STATUS, type Sale, type SaleStatus } from '../types';

const STAGES: Array<{ key: SaleStatus; label: string; description: string }> = [
  { key: SALE_STATUS.QUOTE, label: 'Orçamentos', description: 'Aguardando decisão' },
  { key: SALE_STATUS.CONFIRMED, label: 'Confirmadas', description: 'Prontas para execução' },
  { key: SALE_STATUS.IN_PRODUCTION, label: 'Em produção', description: 'Laboratório e montagem' },
  { key: SALE_STATUS.READY, label: 'Prontas', description: 'Aguardando retirada' },
  { key: SALE_STATUS.DELIVERED, label: 'Entregues', description: 'Vendas concluídas' },
];

const STATUS_LABELS: Record<SaleStatus, string> = {
  DRAFT: 'Rascunho',
  QUOTE: 'Orçamento',
  AWAITING_PAYMENT: 'Aguardando pagamento',
  CONFIRMED: 'Confirmada',
  IN_PRODUCTION: 'Em produção',
  READY: 'Pronta',
  DELIVERED: 'Entregue',
  CANCELLED: 'Cancelada',
  LOST: 'Perdida',
};

function money(cents: number) {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function dateLabel(value?: string | null) {
  return value ? new Date(value).toLocaleDateString('pt-BR') : 'Sem previsão';
}

function SaleCard({
  sale,
  onStatus,
  onDelete,
}: {
  sale: Sale;
  onStatus: (id: string, status: SaleStatus) => void;
  onDelete: (id: string) => void;
}) {
  const nextStatus =
    sale.status === SALE_STATUS.CONFIRMED
      ? SALE_STATUS.IN_PRODUCTION
      : sale.status === SALE_STATUS.IN_PRODUCTION
        ? SALE_STATUS.READY
        : sale.status === SALE_STATUS.READY
          ? SALE_STATUS.DELIVERED
          : null;

  return (
    <article
      draggable={sale.status !== SALE_STATUS.QUOTE}
      onDragStart={(event) => event.dataTransfer.setData('saleId', sale.id)}
      className="group rounded-[1.5rem] border border-border/70 bg-surface p-4 shadow-[0_16px_42px_-34px_rgba(0,0,0,0.55)] transition hover:-translate-y-0.5 hover:border-brandPrimary/30"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-display text-lg font-semibold text-textPrimary">
            {sale.customer.name}
          </p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-textMuted">
            {sale.saleNumber}
            {sale.osNumber ? ' · ' + sale.osNumber : ''}
          </p>
        </div>
        <strong className="shrink-0 font-display text-xl text-brandPrimary">
          {money(sale.totalCents)}
        </strong>
      </div>

      <p className="mt-4 line-clamp-2 text-sm leading-6 text-textSecondary">{sale.product}</p>

      <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-xl bg-background p-3">
          <span className="block text-textMuted">Pagamento</span>
          <strong className={sale.balanceCents ? 'text-warning' : 'text-success'}>
            {sale.balanceCents ? money(sale.balanceCents) + ' a receber' : 'Quitada'}
          </strong>
        </div>
        <div className="rounded-xl bg-background p-3">
          <span className="block text-textMuted">Previsão</span>
          <strong className="text-textPrimary">{dateLabel(sale.expectedDelivery)}</strong>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border/70 pt-3">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onDelete(sale.id)} aria-label="Excluir venda" className="grid h-9 w-9 place-items-center rounded-full text-danger transition hover:bg-danger/10"><Trash2 size={15} /></button>
          {sale.status !== SALE_STATUS.QUOTE && sale.status !== SALE_STATUS.CANCELLED && (
            <>
              <Link to={`/sales/${sale.id}/receipt`} target="_blank" className="grid h-9 w-9 place-items-center rounded-full text-brandPrimary transition hover:bg-brandPrimary/10" title="Ver Comprovante"><ReceiptIcon size={15} /></Link>
              <ReportButton referenceId={sale.id} className="h-9 w-9" />
            </>
          )}
        </div>
        <span className="text-xs font-semibold text-textSecondary">
          {sale.sellerName || 'Sem responsável'}
        </span>
        {sale.status === SALE_STATUS.QUOTE ? (
          <Link
            to={'/sales/' + sale.id + '/edit'}
            className="inline-flex items-center gap-1.5 rounded-full bg-brandPrimary px-3 py-2 text-xs font-semibold text-white"
          >
            Retomar <ArrowRight size={14} />
          </Link>
        ) : nextStatus ? (
          <button
            type="button"
            onClick={() => onStatus(sale.id, nextStatus)}
            className="inline-flex items-center gap-1.5 rounded-full bg-brandPrimary-soft px-3 py-2 text-xs font-semibold text-brandPrimary"
          >
            Avançar <ArrowRight size={14} />
          </button>
        ) : (
          <span className="rounded-full bg-success/10 px-3 py-2 text-xs font-semibold text-success">
            Concluída
          </span>
        )}
      </div>
    </article>
  );
}

export function Sales() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState<'ALL' | SaleStatus>('ALL');
  const [view, setView] = useState<'pipeline' | 'list'>('pipeline');
  const [message, setMessage] = useState('');

  function load() {
    setLoading(true);
    listSales(search, page, 50)
      .then((res) => {
        setSales(res.data);
        setTotalPages(res.meta?.totalPages || 1);
      })
      .catch((error: unknown) =>
        setMessage(error instanceof Error ? error.message : 'Não foi possível carregar vendas.'),
      )
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const timer = setTimeout(load, 400);
    return () => clearTimeout(timer);
  }, [page, search]);

  const visibleSales = useMemo(() => {
    return sales.filter((sale) => {
      return statusFilter === 'ALL' || sale.status === statusFilter;
    });
  }, [sales, statusFilter]);

  const metrics = useMemo(() => {
    const confirmed = sales.filter(
      (sale) => sale.type === 'SALE' && sale.status !== SALE_STATUS.CANCELLED,
    );
    const quoteCount = sales.filter((sale) => sale.status === SALE_STATUS.QUOTE).length;
    const revenue = confirmed.reduce((sum, sale) => sum + sale.totalCents, 0);
    const receivable = confirmed.reduce((sum, sale) => sum + sale.balanceCents, 0);
    const ticket = confirmed.length ? Math.round(revenue / confirmed.length) : 0;
    return { quoteCount, revenue, receivable, ticket, count: confirmed.length };
  }, [sales]);

  async function changeStatus(id: string, status: SaleStatus) {
    setMessage('');
    try {
      const updated = await updateSaleStatus(id, status);
      setSales((current) => current.map((sale) => (sale.id === id ? updated : sale)));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível atualizar a venda.');
    }
  }

  async function removeSale(id: string) {
    if (!window.confirm('Excluir esta venda? O estoque será devolvido e o histórico financeiro será preservado.')) return;
    try {
      await deleteSale(id);
      setSales((current) => current.filter((sale) => sale.id !== id));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível excluir a venda.');
    }
  }

  function onDrop(event: React.DragEvent, status: SaleStatus) {
    event.preventDefault();
    const id = event.dataTransfer.getData('saleId');
    if (id) void changeStatus(id, status);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Central comercial"
        title="Vendas, orçamentos e execução"
        description="Da primeira proposta à entrega: acompanhe conversão, pagamento, produção e próximos passos sem perder contexto."
        actions={
          <>
            <Link
              to="/sales/new?mode=quote"
              className="inline-flex items-center gap-2 rounded-full border border-brandPrimary px-4 py-2.5 text-sm font-semibold text-brandPrimary"
            >
              <Plus size={16} /> Novo orçamento
            </Link>
            <Link
              to="/sales/new?mode=sale"
              className="inline-flex items-center gap-2 rounded-full bg-brandPrimary px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_20px_40px_-20px_rgba(0,59,59,0.9)] hover:bg-brandPrimary-hover active:scale-95"
            >
              <Plus size={16} /> Nova venda
            </Link>
          </>
        }
      />
      <FloatingNotice message={message} onClose={() => setMessage('')} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Vendas confirmadas"
          value={String(metrics.count)}
          detail={money(metrics.revenue) + ' em valor comercial.'}
          tone="primary"
        />
        <MetricCard
          label="Orçamentos abertos"
          value={String(metrics.quoteCount)}
          detail="Propostas que ainda podem converter."
          tone="warning"
        />
        <MetricCard
          label="Valor médio por venda"
          value={money(metrics.ticket)}
          detail="Média das vendas confirmadas."
          tone="success"
        />
        <MetricCard
          label="A receber"
          value={money(metrics.receivable)}
          detail="Saldo futuro do crediário."
          tone="neutral"
        />
      </div>

      <SurfaceCard className="p-4 md:p-5">
        <div className="grid gap-3 lg:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Search
              size={17}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-textMuted"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar cliente, WhatsApp, número, OS ou produto"
              className="w-full rounded-2xl border border-border bg-background py-3 pl-11 pr-4 text-sm outline-none focus:border-brandPrimary"
            />
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-border bg-background p-1.5">
            <Filter size={15} className="ml-2 text-textMuted" />
            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as 'ALL' | SaleStatus)
              }
              className="min-h-10 bg-transparent pr-3 text-sm font-semibold outline-none"
            >
              <option value="ALL">Todas as situações</option>
              {Object.entries(STATUS_LABELS).map(([key, text]) => (
                <option key={key} value={key}>
                  {text}
                </option>
              ))}
            </select>
          </div>
          <div className="flex rounded-2xl border border-border bg-background p-1.5">
            <button
              type="button"
              aria-label="Visão em fluxo"
              onClick={() => setView('pipeline')}
              className={
                'grid h-10 w-10 place-items-center rounded-xl ' +
                (view === 'pipeline' ? 'bg-brandPrimary text-white' : 'text-textMuted')
              }
            >
              <LayoutGrid size={17} />
            </button>
            <button
              type="button"
              aria-label="Visão em lista"
              onClick={() => setView('list')}
              className={
                'grid h-10 w-10 place-items-center rounded-xl ' +
                (view === 'list' ? 'bg-brandPrimary text-white' : 'text-textMuted')
              }
            >
              <List size={17} />
            </button>
            <button
              type="button"
              aria-label="Atualizar"
              onClick={load}
              className="grid h-10 w-10 place-items-center rounded-xl text-textMuted"
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
      </SurfaceCard>

      {view === 'pipeline' ? (
        <div className="relative group">
          <button 
            type="button"
            onClick={() => {
              const el = document.getElementById('kanban-scroll');
              if (el) el.scrollBy({ left: -300, behavior: 'smooth' });
            }}
            className="absolute -left-4 top-1/2 z-10 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-border bg-surface text-brandPrimary shadow-lg transition-transform hover:scale-110 xl:grid"
            aria-label="Rolar para esquerda"
          >
            <ChevronRight className="rotate-180" />
          </button>
          
          <button 
            type="button"
            onClick={() => {
              const el = document.getElementById('kanban-scroll');
              if (el) el.scrollBy({ left: 300, behavior: 'smooth' });
            }}
            className="absolute -right-4 top-1/2 z-10 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-border bg-surface text-brandPrimary shadow-lg transition-transform hover:scale-110 xl:grid"
            aria-label="Rolar para direita"
          >
            <ChevronRight />
          </button>

          {/* Kanban scroll superior trick using transform or just the hidden scrollbar */}
          <div id="kanban-scroll" className="overflow-x-auto pb-4 pt-1 snap-x no-scrollbar animate-slide-up">
            <div className="flex min-w-max gap-4 px-2">
              {STAGES.map((stage) => {
                const stageSales = visibleSales.filter((sale) => sale.status === stage.key);
              const total = stageSales.reduce((sum, sale) => sum + sale.totalCents, 0);
              return (
                <section
                  key={stage.key}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => onDrop(event, stage.key)}
                  className="flex min-h-[34rem] w-[84vw] max-w-[21rem] snap-start flex-col overflow-hidden rounded-[1.75rem] border border-border/70 bg-surface-alt/60 sm:w-80"
                >
                  <div className="border-b border-border bg-surface p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="font-display text-lg font-semibold">{stage.label}</h2>
                        <p className="mt-1 text-xs text-textMuted">{stage.description}</p>
                      </div>
                      <span className="rounded-full bg-background px-3 py-1 text-xs font-bold">
                        {stageSales.length}
                      </span>
                    </div>
                    <p className="mt-3 text-xs font-semibold uppercase tracking-[0.18em] text-brandPrimary">
                      {money(total)}
                    </p>
                  </div>
                  <div className="flex-1 space-y-3 overflow-y-auto p-3">
                    {loading ? (
                      <>
                        <CardSkeleton />
                        <CardSkeleton />
                      </>
                    ) : stageSales.length > 0 ? (
                      stageSales.map((sale) => (
                        <SaleCard key={sale.id} sale={sale} onStatus={changeStatus} onDelete={removeSale} />
                      ))
                    ) : (
                      <EmptyState
                        title="Etapa livre"
                        description="Nenhuma operação nesta fase com os filtros atuais."
                        className="px-4 py-8"
                      />
                    )}
                  </div>
                </section>
              );
            })}
            </div>
          </div>
        </div>
      ) : (
        <SurfaceCard className="overflow-hidden animate-slide-up">
          <div className="divide-y divide-border">
            {loading ? (
              <div className="p-4 md:p-5">
                <ListSkeleton items={5} />
              </div>
            ) : visibleSales.length === 0 ? (
              <div className="p-4 md:p-5">
                <EmptyState
                  title="Nenhuma venda encontrada"
                  description="Ajuste os filtros ou inicie um novo orçamento."
                />
              </div>
            ) : (
              visibleSales.map((sale, index) => (
              <div
                key={sale.id}
                style={{ animationDelay: `${index * 50}ms` }}
                className="group grid gap-4 p-4 transition-all duration-300 hover:bg-surface-alt/70 md:grid-cols-[1.2fr_1fr_0.7fr_auto] md:items-center md:p-5"
              >
                <div>
                  <p className="font-display text-lg font-semibold">{sale.customer.name}</p>
                  <p className="mt-1 text-xs text-textMuted">
                    {sale.saleNumber} · {STATUS_LABELS[sale.status]}
                  </p>
                </div>
                <div className="text-sm text-textSecondary">
                  <p className="line-clamp-1">{sale.product}</p>
                  <p className="mt-1 text-xs">{sale.sellerName || 'Sem responsável'}</p>
                </div>
                <div>
                  <strong className="font-display text-xl text-brandPrimary">
                    {money(sale.totalCents)}
                  </strong>
                  <p className="mt-1 text-xs text-warning">
                    {sale.balanceCents ? money(sale.balanceCents) + ' a receber' : 'Quitada'}
                  </p>
                </div>
                {sale.status === SALE_STATUS.QUOTE ? (
                  <Link
                    to={'/sales/' + sale.id + '/edit'}
                    className="rounded-full bg-brandPrimary px-4 py-2 text-center text-sm font-semibold text-white"
                  >
                    Retomar
                  </Link>
                ) : (
                  <div className="flex items-center justify-end gap-2">
                    {sale.status !== SALE_STATUS.CANCELLED && (
                      <>
                        <Link to={`/sales/${sale.id}/receipt`} target="_blank" className="flex h-8 w-8 items-center justify-center rounded bg-brandPrimary/5 text-brandPrimary transition-all hover:scale-110 hover:bg-brandPrimary/15" title="Ver Comprovante"><ReceiptIcon size={15} /></Link>
                        <ReportButton referenceId={sale.id} className="h-8 w-8 rounded bg-brandPrimary/5 transition-all hover:scale-110 hover:bg-brandPrimary/15" />
                      </>
                    )}
                    <span className="rounded-full bg-surface-alt px-3 py-2 text-center text-xs font-semibold">
                      {dateLabel(sale.expectedDelivery)}
                    </span>
                  </div>
                )}
              </div>
              ))
            )}
          </div>
          {!loading && (page > 1 || page < totalPages) && (
            <div className="flex items-center justify-between border-t border-border/70 bg-surface-alt/50 p-4">
              <button
                disabled={page <= 1}
                onClick={() => setPage(p => p - 1)}
                className="rounded-full border border-border/70 bg-surface px-4 py-2 text-sm font-semibold text-textPrimary transition hover:border-brandPrimary/30 hover:text-brandPrimary disabled:opacity-50"
              >
                Anterior
              </button>
              <span className="text-sm text-textSecondary">Página {page} de {totalPages}</span>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(p => p + 1)}
                className="rounded-full border border-border/70 bg-surface px-4 py-2 text-sm font-semibold text-textPrimary transition hover:border-brandPrimary/30 hover:text-brandPrimary disabled:opacity-50"
              >
                Próxima
              </button>
            </div>
          )}
        </SurfaceCard>
      )}

      <SurfaceCard className="grid gap-4 p-5 md:grid-cols-3">
        <div className="flex gap-3">
          <TrendingUp className="text-brandPrimary" />
          <div>
            <strong className="block">Conversão visível</strong>
            <span className="text-sm text-textSecondary">Orçamentos ficam retomáveis.</span>
          </div>
        </div>
        <div className="flex gap-3">
          <WalletCards className="text-brandPrimary" />
          <div>
            <strong className="block">Financeiro conectado</strong>
            <span className="text-sm text-textSecondary">Entrada e saldo aparecem no cartão.</span>
          </div>
        </div>
        <div className="flex gap-3">
          <CalendarClock className="text-brandPrimary" />
          <div>
            <strong className="block">Próximo passo claro</strong>
            <span className="text-sm text-textSecondary">Prazo e etapa no mesmo lugar.</span>
          </div>
        </div>
      </SurfaceCard>
    </div>
  );
}
