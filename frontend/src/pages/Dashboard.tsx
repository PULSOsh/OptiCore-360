import { useEffect, useMemo, useState } from 'react';

import { EmptyState, MetricCard, PageHeader, SurfaceCard } from '../components/PageChrome';
import { apiPath } from '../services/apiBase';
import type { Goals, Order } from '../types';

type DashboardData = {
  goals: Goals;
  orders: Order[];
};

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
});

function formatCurrency(value: number) {
  return currencyFormatter.format(value || 0);
}

function ProgressRing({ value, color }: { value: number; color: string }) {
  const size = 88;
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const safeValue = Math.max(0, Math.min(100, value));
  const dashOffset = circumference - (circumference * safeValue) / 100;

  return (
    <div className="relative h-24 w-24">
      <svg className="h-full w-full -rotate-90" viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(0,0,0,0.08)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="font-display text-lg font-semibold text-textPrimary">
          {safeValue.toFixed(0)}%
        </span>
      </div>
    </div>
  );
}

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = () => {
    setLoading(true);
    fetch(apiPath('/api/dashboard'))
      .then((res) => res.json())
      .then((resData) => {
        setData(resData);
        setLoading(false);
      })
      .catch((error) => {
        console.error('Erro ao carregar dashboard:', error);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const summary = useMemo(() => {
    if (!data) {
      return null;
    }

    const { goals, orders } = data;
    const monthlyPct = Math.min(100, (goals.monthlyProgress / goals.monthlyTotal) * 100);
    const weeklyPct = Math.min(100, (goals.weeklyProgress / goals.weeklyTotal) * 100);
    const totalRevenue = orders.reduce((sum, order) => sum + (order.value || 0), 0);
    const ticketMedio = orders.length > 0 ? totalRevenue / orders.length : 0;
    const selfRank = goals.ranking.find((rank) => rank.name.toLowerCase().includes('sofia'));
    const mySales = selfRank ? selfRank.sales : goals.weeklyProgress;
    const commission = mySales * 0.06;

    return {
      monthlyPct,
      weeklyPct,
      totalRevenue,
      ticketMedio,
      commission,
      mySales,
    };
  }, [data]);

  const lostSales = data?.goals.lostSales ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Visão geral"
        title="Radar de vendas e operação"
        description="Acompanhe metas, margem, valor médio por venda e os pontos que merecem intervenção imediata sem abrir várias telas."
        actions={
          <>
            <button
              onClick={loadDashboard}
              className="rounded-full border border-border/70 bg-surface px-4 py-2 text-sm font-semibold text-textPrimary transition hover:border-brandPrimary/30 hover:text-brandPrimary"
            >
              Atualizar painel
            </button>
            <button className="rounded-full bg-brandPrimary px-4 py-2 text-sm font-semibold text-white shadow-[0_16px_35px_-22px_rgba(0,59,59,0.8)] transition hover:bg-brandPrimary-hover">
              Abrir atalho de venda
            </button>
          </>
        }
      />

      {loading ? (
        <SurfaceCard className="p-8">
          <div className="space-y-4">
            <div className="h-4 w-40 animate-pulse rounded-full bg-surface-alt" />
            <div className="h-28 rounded-[1.5rem] bg-surface-alt/80 animate-pulse" />
            <div className="grid gap-4 md:grid-cols-4">
              <div className="h-24 rounded-[1.5rem] bg-surface-alt/80 animate-pulse" />
              <div className="h-24 rounded-[1.5rem] bg-surface-alt/80 animate-pulse" />
              <div className="h-24 rounded-[1.5rem] bg-surface-alt/80 animate-pulse" />
              <div className="h-24 rounded-[1.5rem] bg-surface-alt/80 animate-pulse" />
            </div>
          </div>
        </SurfaceCard>
      ) : null}

      {!loading && !data ? (
        <EmptyState
          title="Falha no carregamento"
          description="Não foi possível montar a visão geral agora. Tente atualizar o painel e verifique a conexão com o servidor."
          action={
            <button
              onClick={loadDashboard}
              className="rounded-full bg-brandPrimary px-4 py-2 text-sm font-semibold text-white transition hover:bg-brandPrimary-hover"
            >
              Tentar novamente
            </button>
          }
        />
      ) : null}

      {summary && data ? (
        <>
          <SurfaceCard className="overflow-hidden">
            <div className="grid gap-6 p-5 md:p-6 xl:grid-cols-[1.2fr_0.8fr]">
              <div className="rounded-[2rem] border border-brandPrimary/10 bg-[linear-gradient(135deg,rgba(0,59,59,0.93),rgba(0,79,79,0.82))] p-5 text-white shadow-[0_24px_70px_-42px_rgba(0,59,59,0.75)] md:p-6">
                <p className="text-[10px] font-semibold uppercase tracking-[0.45em] text-brandSecondary-soft/90">
                  Resumo executivo
                </p>
                <div className="mt-4 grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
                  <div>
                    <div className="font-display text-4xl font-semibold tracking-tight md:text-5xl">
                      {formatCurrency(summary.totalRevenue)}
                    </div>
                    <p className="mt-3 max-w-xl text-sm leading-6 text-white/78 md:text-base">
                      Faturamento acumulado nas vendas capturadas pelo sistema, com foco em conversao, margem e leitura rapida para a equipe.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-3 text-xs font-semibold uppercase tracking-[0.25em] text-white/78">
                      <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1">
                        {data.orders.length} vendas ativas
                      </span>
                      <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1">
                        {formatCurrency(summary.ticketMedio)} valor médio por venda
                      </span>
                      <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1">
                        {summary.mySales.toFixed(0)} pontos de comissão
                      </span>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                    <div className="rounded-[1.5rem] border border-white/10 bg-white/10 p-4 backdrop-blur-sm">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.35em] text-white/65">
                            Meta mensal
                          </p>
                          <p className="mt-2 text-sm text-white/70">
                            {formatCurrency(data.goals.monthlyProgress)} de {formatCurrency(data.goals.monthlyTotal)}
                          </p>
                        </div>
                        <ProgressRing value={summary.monthlyPct} color="#e1d0b4" />
                      </div>
                    </div>

                    <div className="rounded-[1.5rem] border border-white/10 bg-white/10 p-4 backdrop-blur-sm">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.35em] text-white/65">
                            Meta semanal
                          </p>
                          <p className="mt-2 text-sm text-white/70">
                            {formatCurrency(data.goals.weeklyProgress)} de {formatCurrency(data.goals.weeklyTotal)}
                          </p>
                        </div>
                        <ProgressRing value={summary.weeklyPct} color="#ffffff" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
                <div className="rounded-[1.75rem] border border-border/70 bg-surface-alt/55 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-textMuted">
                      Classificação interna
                    </p>
                    <span className="rounded-full bg-brandPrimary-soft px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-brandPrimary">
                      Atual
                    </span>
                  </div>
                  <div className="mt-4 space-y-3">
                    {data.goals.ranking.slice(0, 3).map((rank, index) => {
                      const maxSales = data.goals.ranking[0]?.sales || 1;
                      const width = Math.max(12, (rank.sales / maxSales) * 100);
                      return (
                        <div key={rank.name}>
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-semibold text-textPrimary">#{index + 1} {rank.name}</span>
                            <span className="font-semibold text-textSecondary">{rank.sales}</span>
                          </div>
                          <div className="mt-2 h-2 rounded-full bg-surface">
                            <div
                              className="h-2 rounded-full bg-brandPrimary transition-all"
                              style={{ width: `${width}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-[1.75rem] border border-border/70 bg-surface-alt/55 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-textMuted">
                      Alertas
                    </p>
                    <span className="rounded-full bg-warning/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-warning">
                      {lostSales.length}
                    </span>
                  </div>
                  <div className="mt-4 space-y-3">
                    {lostSales.slice(0, 2).map((item) => (
                      <div key={`${item.customer}-${item.date}`} className="rounded-2xl border border-border/70 bg-surface px-4 py-3">
                        <div className="flex items-center justify-between gap-4 text-sm">
                          <span className="font-semibold text-textPrimary">{item.customer}</span>
                          <span className="font-semibold text-danger">{formatCurrency(item.value)}</span>
                        </div>
                        <p className="mt-1 text-xs uppercase tracking-[0.2em] text-textMuted">
                          {item.reason}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </SurfaceCard>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Faturamento do mes"
              value={formatCurrency(data.goals.monthlyProgress)}
              detail={`Meta: ${formatCurrency(data.goals.monthlyTotal)} | ${summary.monthlyPct.toFixed(0)}% concluido`}
              tone="primary"
            />
            <MetricCard
              label="Faturamento da semana"
              value={formatCurrency(data.goals.weeklyProgress)}
              detail={`Meta: ${formatCurrency(data.goals.weeklyTotal)} | ${summary.weeklyPct.toFixed(0)}% concluido`}
              tone="success"
            />
            <MetricCard
              label="Comissao projetada"
              value={formatCurrency(summary.commission)}
              detail="Baseada no desempenho da consultora em destaque."
              tone="warning"
            />
            <MetricCard
              label="Valor médio por venda"
              value={formatCurrency(summary.ticketMedio)}
              detail={`${data.orders.length} vendas registradas no periodo.`}
              tone="neutral"
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
            <SurfaceCard className="p-5 md:p-6">
              <div className="flex items-start justify-between gap-4 border-b border-border/70 pb-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-textMuted">
                    Mix de alta margem
                  </p>
                  <h2 className="mt-2 font-display text-2xl font-semibold text-textPrimary">
                    Acompanhe os itens que puxam o resultado.
                  </h2>
                </div>
                <div className="rounded-full bg-brandPrimary-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.25em] text-brandPrimary">
                  Operacao
                </div>
              </div>

              <div className="mt-5 space-y-5">
                {Object.entries(data.goals.productMix).map(([key, item]) => {
                  const pct = Math.min(100, (item.current / item.target) * 100);
                  return (
                    <div key={key}>
                      <div className="mb-2 flex items-center justify-between gap-4 text-sm">
                        <span className="font-semibold uppercase tracking-[0.2em] text-textSecondary">
                          {item.label}
                        </span>
                        <span className="font-semibold text-textPrimary">
                          {item.current} / {item.target} un ({pct.toFixed(0)}%)
                        </span>
                      </div>
                      <div className="h-3 overflow-hidden rounded-full bg-background ring-1 ring-border/70">
                        <div
                          className="h-full rounded-full bg-[linear-gradient(90deg,#003b3b,#0c7c7c,#e1d0b4)] transition-all duration-700"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </SurfaceCard>

            <SurfaceCard className="p-5 md:p-6">
              <div className="flex items-start justify-between gap-4 border-b border-border/70 pb-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-textMuted">
                    Aceleradores de comissao
                  </p>
                  <h2 className="mt-2 font-display text-2xl font-semibold text-textPrimary">
                    Campanhas ativas e ganhos extras.
                  </h2>
                </div>
                <div className="rounded-full bg-success/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.25em] text-success">
                  Incentivos
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {data.goals.campaigns.map((campaign) => (
                  <div key={campaign.name} className="rounded-2xl border border-border/70 bg-surface-alt/55 p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="font-semibold uppercase tracking-[0.2em] text-textPrimary">
                          {campaign.name}
                        </h3>
                        <p className="mt-2 text-sm leading-6 text-textSecondary">
                          {campaign.description}
                        </p>
                      </div>
                      <span className="rounded-full bg-success/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-success">
                        x{campaign.multiplier}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </SurfaceCard>
          </div>
        </>
      ) : null}
    </div>
  );
}


