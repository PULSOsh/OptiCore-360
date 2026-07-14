import { BarChart3, TrendingUp, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SurfaceCard, MetricCard } from '../components/PageChrome';
import { getStoreDashboard, type StoreDashboardData } from '../services/dashboardApi';

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
function formatCents(value: number): string { return money.format(value / 100); }

export function AdminDashboard() {
  const [data, setData] = useState<StoreDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getStoreDashboard().then(setData).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <SurfaceCard className="h-64 animate-pulse"><span className="sr-only">Carregando visão gerencial</span></SurfaceCard>;
  }

  if (!data) {
    return <SurfaceCard className="p-5"><p className="text-sm text-textSecondary">Não foi possível carregar os dados da loja.</p></SurfaceCard>;
  }

  return (
    <div className="space-y-5">
      <SurfaceCard className="p-6">
        <div className="flex items-center gap-3">
          <TrendingUp className="text-brandPrimary" size={24} />
          <h2 className="font-display text-2xl font-semibold">Visão Gerencial da Loja</h2>
        </div>
        <p className="mt-2 text-sm text-textSecondary">Acompanhe a performance global, metas de venda e campanhas ativas.</p>
      </SurfaceCard>

      <div className="grid gap-4 sm:grid-cols-3">
        <MetricCard
          label="Faturamento do Mês"
          value={formatCents(data.goals.monthlyProgress)}
          detail={`Meta: ${formatCents(data.goals.monthlyTotal)}`}
          tone="primary"
        />
        <MetricCard
          label="Novos Clientes"
          value={data.goals.newCustomersCount.toString()}
          detail={`Meta: ${data.goals.newCustomersTarget}`}
          tone="success"
        />
        <MetricCard
          label="Progresso Semanal"
          value={formatCents(data.goals.weeklyProgress)}
          detail={`Meta: ${formatCents(data.goals.weeklyTotal)}`}
          tone="neutral"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <SurfaceCard className="p-5">
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><Users size={18} className="text-brandPrimary" /> Ranking de Vendas</h3>
          <div className="mt-4 space-y-4">
            {data.goals.ranking.map((rank, i) => (
              <div key={i} className="flex items-center justify-between rounded-xl bg-surface-alt p-3">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{rank.avatar}</span>
                  <span className="font-semibold">{rank.name}</span>
                </div>
                <span className="text-sm font-semibold text-brandPrimary">{formatCents(rank.sales)}</span>
              </div>
            ))}
          </div>
        </SurfaceCard>

        <SurfaceCard className="p-5">
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><BarChart3 size={18} className="text-brandPrimary" /> Mix de Produtos</h3>
          <div className="mt-4 space-y-4">
            {Object.values(data.goals.productMix).map((mix, i) => (
              <div key={i}>
                <div className="flex justify-between text-sm font-semibold">
                  <span>{mix.label}</span>
                  <span>{mix.current} / {mix.target}</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-alt">
                  <div className="h-full rounded-full bg-brandPrimary" style={{ width: `${Math.min(100, (mix.current / mix.target) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </SurfaceCard>
      </div>

      <SurfaceCard className="p-5">
        <h3 className="font-display text-lg font-semibold">Campanhas Ativas</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {data.goals.campaigns.map((camp, i) => (
            <div key={i} className="rounded-2xl border border-brandPrimary/20 bg-brandPrimary/5 p-4">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-brandPrimary">{camp.name}</h4>
                <span className="rounded-full bg-brandPrimary px-2 py-1 text-xs font-bold text-white">{camp.multiplier}x</span>
              </div>
              <p className="mt-2 text-sm text-textSecondary">{camp.description}</p>
            </div>
          ))}
        </div>
      </SurfaceCard>
    </div>
  );
}
