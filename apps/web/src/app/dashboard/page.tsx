'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMe } from '@/lib/me-context';
import { api, type Lead, type FinanceSummary, type OperationsHealth } from '@/lib/api';
import { EmptyState } from '@/lib/brand/EmptyState';

function currency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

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
  const [finance, setFinance] = useState<FinanceSummary | null>(null);
  const [operationsHealth, setOperationsHealth] = useState<OperationsHealth | null>(null);
  const [financeAllowed, setFinanceAllowed] = useState(true);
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
    api
      .getFinanceSummary()
      .then(setFinance)
      .catch(() => setFinanceAllowed(false));
    api.getOperationsHealth().then(setOperationsHealth).catch(() => setOperationsHealth(null));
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
          <span className="kpi-label">Vendas de óculos e lentes</span>
          <div className="kpi-value sensitive-value">{finance ? currency(finance.byType.VENDA.revenue) : '—'}</div>
          <span className="trend">
            {finance ? `${finance.byType.VENDA.salesCount} venda(s) · base da meta` : !financeAllowed ? 'Sem acesso' : 'Carregando...'}
          </span>
        </div>

        <div className="card kpi neu">
          <span className="kpi-label">A receber em aberto</span>
          <div className="kpi-value sensitive-value">{finance ? currency(finance.receivableOutstanding) : '—'}</div>
          <span className="trend warn">
            {finance ? '' : !financeAllowed ? 'Sem acesso' : 'Carregando...'}
          </span>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-title">
          <div>
            <h3>Saúde operacional</h3>
            <p className="muted">Pendências que precisam de ação da equipe hoje.</p>
          </div>
          <Link href="/dashboard/caixa" className="btn-link">Abrir operação →</Link>
        </div>
        {!operationsHealth ? (
          <div className="empty-state">Carregando pendências...</div>
        ) : (
          <div className="grid grid-4">
            <Link href="/dashboard/caixa" className="list-row" style={{ textDecoration: 'none' }}>
              <span className="rank-num">CX</span>
              <div>
                <b style={{ fontSize: 11 }}>Caixas em atenção</b>
                <small className="muted" style={{ display: 'block' }}>abertos há mais de 24h</small>
              </div>
              <strong style={{ color: operationsHealth.cash.requiringAttention ? 'var(--danger)' : 'var(--success)' }}>
                {operationsHealth.cash.requiringAttention}
              </strong>
            </Link>
            <Link href="/dashboard/os" className="list-row" style={{ textDecoration: 'none' }}>
              <span className="rank-num">OS</span>
              <div>
                <b style={{ fontSize: 11 }}>OS atrasadas</b>
                <small className="muted" style={{ display: 'block' }}>fora do prazo previsto</small>
              </div>
              <strong style={{ color: operationsHealth.serviceOrders.overdue ? 'var(--danger)' : 'var(--success)' }}>
                {operationsHealth.serviceOrders.overdue}
              </strong>
            </Link>
            <Link href="/dashboard/os" className="list-row" style={{ textDecoration: 'none' }}>
              <span className="rank-num">PR</span>
              <div>
                <b style={{ fontSize: 11 }}>OS sem prazo</b>
                <small className="muted" style={{ display: 'block' }}>precisam de previsão</small>
              </div>
              <strong style={{ color: operationsHealth.serviceOrders.withoutDeadline ? 'var(--warning)' : 'var(--success)' }}>
                {operationsHealth.serviceOrders.withoutDeadline}
              </strong>
            </Link>
            <Link href="/dashboard/clientes" className="list-row" style={{ textDecoration: 'none' }}>
              <span className="rank-num">LG</span>
              <div>
                <b style={{ fontSize: 11 }}>Cadastro pendente</b>
                <small className="muted" style={{ display: 'block' }}>sem consentimento registrado</small>
              </div>
              <strong style={{ color: operationsHealth.customers.withoutConsent ? 'var(--warning)' : 'var(--success)' }}>
                {operationsHealth.customers.withoutConsent}
              </strong>
            </Link>
          </div>
        )}
      </div>

      <div className="grid grid-2" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-title">
            <h3>Desempenho da rede</h3>
          </div>
          <EmptyState
            illustration="no-data"
            title="Gráfico em construção"
            description="O gráfico de faturamento, lucro e meta desta rede será exibido aqui em uma próxima atualização."
          />
        </div>
        <div className="card">
          <div className="card-title">
            <h3>Operação do dia</h3>
          </div>
          <EmptyState
            illustration="no-data"
            title="Agenda ainda não disponível"
            description="Ordens de serviço e estoque já podem ser acompanhados em suas próprias áreas. A agenda de atendimentos chega em uma próxima fase."
          />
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
            <EmptyState
              illustration="empty-crm"
              title="Nenhum lead no funil ainda"
              description="Cadastre o primeiro contato para começar a acompanhar oportunidades comerciais."
              action={
                <Link href="/dashboard/crm" className="btn btn-secondary" style={{ width: 'auto' }}>
                  Abrir funil
                </Link>
              }
            />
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
          {!financeAllowed ? (
            <div className="empty-state">Sem permissão para consultar dados financeiros.</div>
          ) : !finance ? (
            <div className="empty-state">Carregando...</div>
          ) : (
            <>
              <div className="list-row">
                <span className="rank-num">R$</span>
                <div>
                  <b style={{ fontSize: 11 }}>Faturamento total do mês</b>
                </div>
                <span className="sensitive-value" style={{ fontSize: 11 }}>{currency(finance.revenueThisMonth)}</span>
              </div>
              <div className="list-row">
                <span className="rank-num">OL</span>
                <div>
                  <b style={{ fontSize: 11 }}>Óculos e lentes</b>
                </div>
                <span className="sensitive-value" style={{ fontSize: 11 }}>{currency(finance.byType.VENDA.revenue)}</span>
              </div>
              <div className="list-row">
                <span className="rank-num">C</span>
                <div>
                  <b style={{ fontSize: 11 }}>Consertos</b>
                </div>
                <span className="sensitive-value" style={{ fontSize: 11 }}>{currency(finance.byType.CONSERTO.revenue)}</span>
              </div>
              <div className="list-row">
                <span className="rank-num">R$</span>
                <div>
                  <b style={{ fontSize: 11 }}>Pagamentos brutos no mês</b>
                  <small className="muted" style={{ display: 'block' }}>
                    {finance.paymentExceptions.count > 0
                      ? `${finance.paymentExceptions.count} pagamento(s) de canceladas a conciliar`
                      : 'Pela data do pagamento; não é nova venda'}
                  </small>
                </div>
                <span className="sensitive-value" style={{ fontSize: 11 }}>{currency(finance.receivedThisMonth)}</span>
              </div>
              <div className="list-row">
                <span className="rank-num">R$</span>
                <div>
                  <b style={{ fontSize: 11 }}>Recebido líquido registrado</b>
                  <small className="muted" style={{ display: 'block' }}>Pagamentos menos {currency(finance.refundsThisMonth)} em devoluções lançadas</small>
                </div>
                <span className="sensitive-value" style={{ fontSize: 11 }}>{currency(finance.netReceivedThisMonth)}</span>
              </div>
              <div className="list-row">
                <span className="rank-num">R$</span>
                <div>
                  <b style={{ fontSize: 11 }}>A receber</b>
                </div>
                <span className="sensitive-value" style={{ fontSize: 11 }}>{currency(finance.receivableOutstanding)}</span>
              </div>
              <div className="list-row">
                <span className="rank-num">R$</span>
                <div>
                  <b style={{ fontSize: 11 }}>A pagar</b>
                </div>
                <span className="sensitive-value" style={{ fontSize: 11 }}>{currency(finance.payablePending)}</span>
              </div>
              <span className="trend" style={{ display: 'block', marginTop: 8 }}>
                <Link href="/dashboard/financeiro" style={{ color: 'inherit' }}>
                  Ver financeiro completo →
                </Link>
              </span>
            </>
          )}
        </div>
      </div>
    </>
  );
}
