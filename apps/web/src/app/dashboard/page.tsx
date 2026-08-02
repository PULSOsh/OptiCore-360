'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMe } from '@/lib/me-context';
import { api, type Lead } from '@/lib/api';

const FUNNEL_STAGES: { value: string; label: string }[] = [
  { value: 'NOVO_CONTATO', label: 'Novo contato' },
  { value: 'QUALIFICADO', label: 'Qualificado' },
  { value: 'ORCAMENTO_ENVIADO', label: 'Orçamento enviado' },
  { value: 'NEGOCIACAO', label: 'Negociação' },
  { value: 'GANHO', label: 'Ganho' },
];

export default function DashboardPage() {
  const me = useMe();
  const [customerCount, setCustomerCount] = useState<number | null>(null);
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const primaryRole = me.memberships[0]?.role;

  useEffect(() => {
    api
      .listCustomers()
      .then((r) => setCustomerCount(r.customers.length))
      .catch(() => setCustomerCount(null));
    api
      .listLeads()
      .then((r) => setLeads(r.leads))
      .catch(() => setLeads(null));
  }, []);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Dashboard do {primaryRole?.name.toLowerCase() ?? 'proprietário'}</h1>
          <p>Saúde, KPIs, gráfico, operação e widgets</p>
        </div>
      </div>

      <div className="grid grid-4">
        <div className="card health">
          <div className="health-top">
            <div>
              <h2>Olá, {me.user.name.split(' ')[0]}</h2>
              <p>
                {me.tenant?.name} está no plano {me.tenant?.plan.toLowerCase()}
                {me.tenant?.status === 'TRIAL' ? ' (teste grátis)' : ''}. Continue cadastrando clientes e receitas
                para liberar os próximos indicadores.
              </p>
            </div>
          </div>
          <div className="health-factors">
            <span>Fase 1 · Núcleo óptico em construção</span>
          </div>
        </div>

        <div className="card kpi neu">
          <span className="kpi-label">Clientes cadastrados</span>
          <div className="kpi-value">{customerCount ?? '—'}</div>
          <span className="trend">
            <Link href="/dashboard/clientes" style={{ color: 'inherit' }}>
              Ver clientes →
            </Link>
          </span>
        </div>

        <div className="card kpi neu">
          <span className="kpi-label">Faturamento do período</span>
          <div className="kpi-value">—</div>
          <span className="trend warn">Disponível quando o módulo de Vendas for lançado</span>
        </div>

        <div className="card kpi neu">
          <span className="kpi-label">Pendências críticas</span>
          <div className="kpi-value">—</div>
          <span className="trend warn">Disponível quando Agenda e OS forem lançados</span>
        </div>
      </div>

      <div className="grid grid-2" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-title">
            <h3>Desempenho da rede</h3>
          </div>
          <div className="empty-state">
            O gráfico de faturamento, lucro e meta aparece aqui assim que o módulo de Vendas estiver disponível.
          </div>
        </div>
        <div className="card">
          <div className="card-title">
            <h3>Operação do dia</h3>
          </div>
          <div className="empty-state">Ordens de serviço, estoque e agenda aparecerão aqui nas próximas fases.</div>
        </div>
      </div>

      <div className="grid grid-3" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-title">
            <h3>Sua unidade</h3>
          </div>
          {me.memberships.map((m) => (
            <div className="list-row" key={m.unit.id}>
              <span className="rank-num">{m.unit.type.slice(0, 2)}</span>
              <div>
                <b style={{ fontSize: 11 }}>{m.unit.name}</b>
                <small className="muted" style={{ display: 'block' }}>
                  {m.role.name}
                </small>
              </div>
              <span />
            </div>
          ))}
        </div>
        <div className="card">
          <div className="card-title">
            <h3>Funil comercial</h3>
          </div>
          {!leads ? (
            <div className="empty-state">Carregando...</div>
          ) : leads.length === 0 ? (
            <div className="empty-state">
              Nenhum lead cadastrado ainda.{' '}
              <Link href="/dashboard/crm" style={{ color: 'inherit', textDecoration: 'underline' }}>
                Abrir funil
              </Link>
            </div>
          ) : (
            <>
              {FUNNEL_STAGES.map((stage) => (
                <div className="list-row" key={stage.value}>
                  <span className="rank-num">{leads.filter((l) => l.stage === stage.value).length}</span>
                  <div>
                    <b style={{ fontSize: 11 }}>{stage.label}</b>
                  </div>
                  <span />
                </div>
              ))}
              <span className="trend" style={{ display: 'block', marginTop: 8 }}>
                <Link href="/dashboard/crm" style={{ color: 'inherit' }}>
                  Ver funil completo →
                </Link>
              </span>
            </>
          )}
        </div>
        <div className="card">
          <div className="card-title">
            <h3>Resumo financeiro</h3>
          </div>
          <div className="empty-state">Disponível com o módulo Financeiro.</div>
        </div>
      </div>
    </>
  );
}
