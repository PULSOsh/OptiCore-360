import { Bell, CreditCard, Database, Monitor, Palette, Plug, Settings as SettingsIcon, ShieldCheck, Sparkles, Users } from 'lucide-react';

import { MetricCard, PageHeader, SurfaceCard } from '../components/PageChrome';
import { StoreIdentityForm } from './StoreIdentityForm';

const preferenceRows = [
  { label: 'Operação da loja', value: 'Ativa', detail: 'Fluxos principais liberados para a equipe.' },
  { label: 'Alertas automáticos', value: 'WhatsApp + e-mail', detail: 'Lembretes de agenda e pos-venda.' },
  { label: 'Permissões', value: 'Por perfil', detail: 'Acesso separado por função.' },
  { label: 'Sincronização', value: 'Conectado', detail: 'Dados atualizados em tempo real.' },
];

const moduleCards = [
  {
    title: 'Identidade visual',
    icon: Palette,
    description: 'Ajuste o tom visual do sistema sem perder a assinatura da marca.',
    items: ['Tema claro aprimorado', 'Identidade da rede', 'Cartões de destaque'],
  },
  {
    title: 'Comunicação',
    icon: Bell,
    description: 'Centralize notificações e lembretes para cliente e equipe.',
    items: ['Agenda automática', 'Avisos de entrega', 'Campanhas de retorno'],
  },
  {
    title: 'Financeiro',
    icon: CreditCard,
    description: 'Padronize recebimentos, comissões e a visão de caixa.',
    items: ['Formas de pagamento', 'Comissão por vendedor', 'Conta de recebimento'],
  },
  {
    title: 'Integrações',
    icon: Plug,
    description: 'Conecte o ERP com canais de entrada, saída e automação.',
    items: ['WhatsApp', 'E-mail transacional', 'Importação de XML'],
  },
  {
    title: 'Segurança',
    icon: ShieldCheck,
    description: 'Controle de acesso e trilha de auditoria para a operação.',
    items: ['Perfis por cargo', 'Log de alterações', 'Bloqueio por módulo'],
  },
  {
    title: 'Dados e inteligência',
    icon: Database,
    description: 'Organize indicadores para a tomada de decisão da gestão.',
    items: ['Indicadores do dia', 'Histórico consolidado', 'Exportação de relatórios'],
  },
];

export function Settings() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Configurações"
        title="Centro de comando do sistema"
        description="Ajuste a experiência visual, níveis de acesso e integrações para manter a operação fluida em escritório e no celular."
        actions={
          <>
            <button className="rounded-full border border-border/70 bg-surface px-4 py-2 text-sm font-semibold text-textPrimary transition hover:border-brandPrimary/30 hover:text-brandPrimary">
              Restaurar padrão
            </button>
            <button className="rounded-full bg-brandPrimary px-4 py-2 text-sm font-semibold text-white shadow-[0_16px_35px_-22px_rgba(0,59,59,0.8)] transition hover:bg-brandPrimary-hover">
              Salvar alterações
            </button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Loja ativa"
          value="Centro"
          detail="Unidade principal em uso pela equipe."
          tone="primary"
        />
        <MetricCard
          label="Equipe conectada"
          value="18"
          detail="Usuários com acesso liberado hoje."
          tone="success"
        />
        <MetricCard
          label="Canal de alerta"
          value="4"
          detail="Fluxos ativos de aviso e acompanhamento."
          tone="warning"
        />
        <MetricCard
          label="Situação da base"
          value="Conectado"
          detail="Integracao sincronizada com o servidor."
          tone="neutral"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="flex flex-col gap-6">
          <StoreIdentityForm />

          <SurfaceCard className="p-5 md:p-6">
            <div className="flex items-start justify-between gap-4 border-b border-border/70 pb-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-textPrimary">Preferências gerais</h2>
                <p className="mt-2 text-sm text-textSecondary">
                  A estrutura abaixo resume os pontos que mais afetam a percepção do sistema.
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brandPrimary-soft text-brandPrimary">
                <Sparkles size={18} />
              </div>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {preferenceRows.map((row) => (
                <div key={row.label} className="rounded-2xl border border-border/70 bg-surface-alt/60 p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.3em] text-textMuted">
                    {row.label}
                  </div>
                  <div className="mt-2 text-lg font-semibold text-textPrimary">{row.value}</div>
                  <p className="mt-2 text-sm leading-6 text-textSecondary">{row.detail}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 rounded-3xl border border-border/70 bg-[linear-gradient(135deg,rgba(0,59,59,0.06),rgba(225,208,180,0.14))] p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-textMuted">
                    Desenho sugerido
                  </p>
                  <h3 className="mt-2 font-display text-xl font-semibold text-textPrimary">
                    Interface mais limpa, com prioridade para vendas e atendimento.
                  </h3>
                </div>
                <button className="rounded-full border border-brandPrimary/20 bg-white px-4 py-2 text-sm font-semibold text-brandPrimary transition hover:bg-brandPrimary-soft">
                  Aplicar recomendacao
                </button>
              </div>
            </div>
          </SurfaceCard>
        </div>

        <SurfaceCard className="p-5 md:p-6">
          <div className="flex items-center gap-3 border-b border-border/70 pb-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brandPrimary-soft text-brandPrimary">
              <Users size={17} />
            </div>
            <div>
              <h2 className="font-display text-2xl font-semibold text-textPrimary">Governanca de equipe</h2>
              <p className="mt-1 text-sm text-textSecondary">
                Acesso, permissoes e visibilidade por perfil.
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {[
              'Administrador com visao total do sistema',
              'Vendedor com foco em CRM, vendas e agenda',
              'Estoquista com leitura rapida de reposicao',
              'Financeiro com relatorios e conciliacao',
            ].map((item) => (
              <div key={item} className="flex items-center gap-3 rounded-2xl border border-border/70 bg-surface-alt/50 px-4 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-success" />
                <span className="text-sm font-medium text-textPrimary">{item}</span>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-3xl border border-border/70 bg-surface-alt/60 p-4">
            <div className="flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-surface text-brandPrimary shadow-sm">
                <Monitor size={18} />
              </div>
              <div>
                <p className="font-semibold text-textPrimary">Experiencia responsiva</p>
                <p className="text-sm text-textSecondary">
                  O menu lateral vira painel deslizante no celular e o conteúdo ocupa toda a tela.
                </p>
              </div>
            </div>
          </div>
        </SurfaceCard>
      </div>

      <SurfaceCard className="p-5 md:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-border/70 pb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-textPrimary">Modulos principais</h2>
            <p className="mt-2 text-sm text-textSecondary">
              Cada area do sistema tem uma função visual e operacional clara.
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brandSecondary-soft text-brandPrimary">
            <SettingsIcon size={18} />
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {moduleCards.map((card) => {
            const Icon = card.icon;

            return (
              <div key={card.title} className="rounded-3xl border border-border/70 bg-background/70 p-4 shadow-[0_18px_40px_-34px_rgba(0,0,0,0.35)]">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brandPrimary-soft text-brandPrimary">
                    <Icon size={17} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-textPrimary">{card.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-textSecondary">{card.description}</p>
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  {card.items.map((item) => (
                    <div key={item} className="flex items-center justify-between rounded-2xl bg-surface px-4 py-3 text-sm text-textPrimary">
                      <span>{item}</span>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.3em] text-brandPrimary">Ativo</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </SurfaceCard>
    </div>
  );
}

