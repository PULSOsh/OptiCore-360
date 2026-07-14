import { useEffect, useState } from 'react';
import { Target, Loader2 } from 'lucide-react';
import { PageHeader, MetricCard, SurfaceCard } from '../components/PageChrome';
import { apiPath } from '../services/apiBase';
import { apiFetch } from '../services/apiClient';
import { useAuth } from '../auth/AuthProvider';

const api = apiPath('');
const money = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v / 100);

export function MyPerformance() {
  const { user } = useAuth();
  const [d, setD] = useState<any>();
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    apiFetch(api + '/api/team/performance/' + user.id)
      .then(r => {
        if (!r.ok) throw new Error('Falha ao carregar dados');
        return r.json();
      })
      .then(setD)
      .catch(() => setError(true));
  }, [user?.id]);

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Meu desempenho" title="Metas e comissão" description="Acompanhe sua evolução."/>
        <SurfaceCard className="p-8 text-center flex flex-col items-center justify-center border-dashed border-2">
          <div className="grid h-16 w-16 place-items-center rounded-full bg-brandPrimary/10 text-brandPrimary mb-4">
            <Target size={32} />
          </div>
          <h2 className="text-lg font-semibold text-textPrimary">Nenhuma meta configurada</h2>
          <p className="mt-2 text-sm text-textSecondary max-w-md">No momento não existem metas ou indicadores de desempenho ativos para o seu perfil. Converse com o administrador caso acredite ser um erro.</p>
        </SurfaceCard>
      </div>
    );
  }
  if (!d) return <div className="flex h-40 items-center justify-center"><Loader2 size={32} className="animate-spin text-brandPrimary" /></div>;

  const pct = d.goalCents ? Math.min(100, d.salesCents / d.goalCents * 100) : 0;
  
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Meu desempenho" title="Metas e comissão" description="Acompanhe sua evolução no mês."/>
      <div className="grid gap-4 sm:grid-cols-3">
        <MetricCard label="Vendas" value={money(d.salesCents)} detail="Vendas confirmadas" tone="primary"/>
        <MetricCard label="Meta" value={money(d.goalCents)} detail={pct.toFixed(0)+'% concluída'} tone="success"/>
        <MetricCard label="Comissão estimada" value={money(d.commissionCents)} detail="Sobre vendas elegíveis" tone="warning"/>
      </div>
      <SurfaceCard className="p-6">
        <h2 className="font-display text-xl font-semibold">Progresso mensal</h2>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-surface-alt">
          <div className="h-full bg-brandPrimary transition-all duration-1000" style={{width:pct+'%'}}/>
        </div>
        <p className="mt-3 text-sm text-textSecondary">
          {d.goalCents > 0 ? `Faltam ${money(Math.max(0,d.goalCents-d.salesCents))} para a meta.` : 'Meta não estipulada para o período.'}
        </p>
      </SurfaceCard>
    </div>
  );
}
