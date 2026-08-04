'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, ApiError, type ServiceOrder, type Warranty, type AuditLog } from '@/lib/api';
import { useSetCrumb } from '@/lib/crumb-context';

const MONTAGEM_STAGES: { value: string; label: string }[] = [
  { value: 'AGUARDANDO_LABORATORIO', label: 'Aguardando laboratório' },
  { value: 'EM_MONTAGEM', label: 'Em montagem' },
  { value: 'CONFERENCIA', label: 'Conferência' },
  { value: 'PRONTO_ENTREGA', label: 'Pronto para entrega' },
  { value: 'ENTREGUE', label: 'Entregue' },
];

const CONSERTO_STAGES: { value: string; label: string }[] = [
  { value: 'CONSERTANDO', label: 'Consertando' },
  { value: 'FINALIZANDO', label: 'Finalizando' },
  { value: 'ENTREGUE', label: 'Entregue' },
];

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  AGUARDANDO_LABORATORIO: { label: 'Aguardando laboratório', className: 'attention' },
  EM_MONTAGEM: { label: 'Em montagem', className: 'attention' },
  CONFERENCIA: { label: 'Conferência', className: 'attention' },
  PRONTO_ENTREGA: { label: 'Pronto para entrega', className: 'ok' },
  CONSERTANDO: { label: 'Consertando', className: 'attention' },
  FINALIZANDO: { label: 'Finalizando', className: 'attention' },
  ENTREGUE: { label: 'Entregue', className: 'ok' },
  CANCELADA: { label: 'Cancelada', className: 'critical' },
};

const WARRANTY_TYPE_LABELS: Record<string, string> = {
  GARANTIA: 'Garantia',
  REMAKE: 'Remake',
  AJUSTE: 'Ajuste',
  RECLAMACAO: 'Reclamação',
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  DINHEIRO: 'Dinheiro',
  CARTAO_CREDITO: 'Cartão de crédito',
  CARTAO_DEBITO: 'Cartão de débito',
  PIX: 'Pix',
  CREDIARIO: 'Crediário',
  BOLETO: 'Boleto',
};

function nextStage(stages: { value: string }[], stage: string): string | null {
  const order = stages.map((s) => s.value);
  const index = order.indexOf(stage);
  if (index === -1 || index === order.length - 1) return null;
  return order[index + 1];
}

export default function OsDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [order, setOrder] = useState<ServiceOrder | null>(null);
  const [warranties, setWarranties] = useState<Warranty[]>([]);
  const [logs, setLogs] = useState<AuditLog[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useSetCrumb(order?.customer?.name ? `OS · ${order.customer.name}` : undefined);

  async function reload() {
    try {
      const { serviceOrder } = await api.getServiceOrder(params.id);
      setOrder(serviceOrder);

      if (serviceOrder.customerId) {
        api
          .listWarranties(serviceOrder.customerId)
          .then((r) => setWarranties(r.warranties.filter((w) => w.saleId === serviceOrder.saleId)))
          .catch(() => setWarranties([]));
      }

      api
        .listAuditLogs({ entity: 'ServiceOrder', entityId: serviceOrder.id })
        .then((r) => setLogs(r.logs))
        .catch(() => setLogs(null));
    } catch (err) {
      setError(err instanceof ApiError && err.status === 404 ? 'Ordem de serviço não encontrada.' : 'Erro ao carregar.');
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function handleAdvance() {
    if (!order) return;
    const stages = order.workflow === 'CONSERTO' ? CONSERTO_STAGES : MONTAGEM_STAGES;
    const next = nextStage(stages, order.status);
    if (!next) return;
    setActionError(null);
    try {
      await api.updateServiceOrderStatus(order.id, next);
      reload();
    } catch {
      setActionError('Não foi possível mover a ordem de serviço.');
    }
  }

  async function handlePrintLabel() {
    setActionError(null);
    try {
      const blob = await api.generateLabelsPdf({ template: 'OS', ids: [params.id] });
      window.open(URL.createObjectURL(blob), '_blank');
    } catch {
      setActionError('Não foi possível gerar a etiqueta.');
    }
  }

  async function handleCancel() {
    if (!order) return;
    setActionError(null);
    try {
      await api.updateServiceOrderStatus(order.id, 'CANCELADA');
      reload();
    } catch {
      setActionError('Não foi possível cancelar a ordem de serviço.');
    }
  }

  if (error) return <div className="auth-error">{error}</div>;
  if (!order) return null;

  const status = STATUS_LABEL[order.status] ?? { label: order.status, className: 'info' };
  const isConserto = order.workflow === 'CONSERTO';
  const stages = isConserto ? CONSERTO_STAGES : MONTAGEM_STAGES;
  const next = nextStage(stages, order.status);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{isConserto ? 'Conserto' : 'OS'} {order.sourceRecordId ? `#${order.sourceRecordId}` : `#${order.id.slice(0, 8)}`}</h1>
          <p>
            {order.customer ? (
              <Link href={`/dashboard/clientes/${order.customer.id}`} className="btn-link">
                {order.customer.name}
              </Link>
            ) : (
              'Cliente'
            )}
            {isConserto ? ' · venda avulsa de conserto' : ' · montagem de óculos'}
          </p>
        </div>
        <div className="actions" style={{ flexWrap: 'wrap', gap: 8 }}>
          <span className={`status ${status.className}`}>{status.label}</span>
          {next && (
            <button className="btn btn-secondary" onClick={handleAdvance}>
              Avançar para {stages.find((s) => s.value === next)?.label}
            </button>
          )}
          {order.status !== 'ENTREGUE' && order.status !== 'CANCELADA' && (
            <button className="btn btn-secondary" onClick={handleCancel}>
              Cancelar
            </button>
          )}
          <button className="btn btn-secondary" onClick={handlePrintLabel}>
            Imprimir etiqueta
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => router.push(isConserto ? '/dashboard/conserto' : '/dashboard/os')}
          >
            Voltar ao painel
          </button>
        </div>
      </div>

      {actionError && <div className="auth-error" style={{ marginBottom: 16 }}>{actionError}</div>}

      <div className="grid grid-2">
        <div className="card">
          <div className="card-title">
            <h3>Dados da OS</h3>
          </div>
          <div className="list-row">
            <span style={{ fontSize: 11 }}>Aberta em</span>
            <span />
            <b style={{ fontSize: 11 }}>{new Date(order.openedAt ?? order.createdAt).toLocaleDateString('pt-BR')}</b>
          </div>
          <div className="list-row">
            <span style={{ fontSize: 11 }}>Previsão de entrega</span>
            <span />
            <b style={{ fontSize: 11 }}>
              {order.expectedDate ? new Date(order.expectedDate).toLocaleDateString('pt-BR') : '—'}
            </b>
          </div>
          <div className="list-row">
            <span style={{ fontSize: 11 }}>Entregue em</span>
            <span />
            <b style={{ fontSize: 11 }}>
              {order.deliveredAt ? new Date(order.deliveredAt).toLocaleDateString('pt-BR') : '—'}
            </b>
          </div>
          <div className="list-row">
            <span style={{ fontSize: 11 }}>Laboratório / profissional</span>
            <span />
            <b style={{ fontSize: 11 }}>{order.laboratory ?? order.professional ?? '—'}</b>
          </div>
          {order.notes && (
            <div className="list-row">
              <span style={{ fontSize: 11 }}>Observações</span>
              <span />
              <b style={{ fontSize: 11 }}>{order.notes}</b>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-title">
            <h3>Venda vinculada</h3>
          </div>
          {order.sale ? (
            <>
              {order.sale.items.map((item) => (
                <div className="list-row" key={item.id}>
                  <span style={{ fontSize: 11 }}>
                    {item.description} × {item.quantity}
                  </span>
                  <span />
                  <b style={{ fontSize: 11 }}>
                    {Number(item.unitPrice).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </b>
                </div>
              ))}
              {order.sale.payments?.map((p) => (
                <div className="list-row" key={p.id}>
                  <span style={{ fontSize: 11 }}>{PAYMENT_METHOD_LABELS[p.method] ?? p.method}</span>
                  <span />
                  <b style={{ fontSize: 11 }}>
                    {Number(p.amount).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </b>
                </div>
              ))}
              <div className="actions" style={{ marginLeft: 0, marginTop: 12 }}>
                <Link className="btn btn-secondary" href={`/dashboard/vendas/${order.sale.id}`}>
                  Ver comprovante da venda
                </Link>
              </div>
            </>
          ) : (
            <p className="muted" style={{ fontSize: 12 }}>
              Esta OS não está vinculada a nenhuma venda.
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-2" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-title">
            <h3>Garantias e remakes</h3>
          </div>
          {warranties.length === 0 ? (
            <p className="muted" style={{ fontSize: 12 }}>
              Nenhuma solicitação de garantia para esta venda.
            </p>
          ) : (
            warranties.map((w) => (
              <div className="list-row" key={w.id}>
                <span style={{ fontSize: 11 }}>
                  {WARRANTY_TYPE_LABELS[w.type] ?? w.type} — {w.description}
                </span>
                <span />
                <span className={`status ${w.status === 'CONCLUIDA' ? 'ok' : 'attention'}`}>{w.status}</span>
              </div>
            ))
          )}
        </div>

        <div className="card">
          <div className="card-title">
            <h3>Linha do tempo</h3>
          </div>
          {logs === null ? (
            <p className="muted" style={{ fontSize: 12 }}>
              Sem acesso à trilha de auditoria nesta unidade.
            </p>
          ) : logs.length === 0 ? (
            <p className="muted" style={{ fontSize: 12 }}>
              Nenhum evento registrado ainda.
            </p>
          ) : (
            <div className="timeline">
              {logs.map((log) => (
                <div className="list-row" key={log.id}>
                  <span style={{ fontSize: 11 }}>{log.action}</span>
                  <span />
                  <small className="muted">{new Date(log.createdAt).toLocaleString('pt-BR')}</small>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
