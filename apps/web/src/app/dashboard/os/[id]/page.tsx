'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, ApiError, type ServiceOrder, type Warranty, type AuditLog } from '@/lib/api';
import { useSetCrumb } from '@/lib/crumb-context';
import { GlassesBlueprint, GLASSES_PART_LABELS, type GlassesPart } from '../../conserto/glasses-blueprint';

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

function statusErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Não foi possível atualizar a ordem de serviço.';
  const messages: Record<string, string> = {
    salto_de_etapa: 'Essa OS só pode avançar para a próxima etapa válida.',
    entrega_antes_de_pronto: 'A entrega só pode ser confirmada depois de “Pronto para entrega”.',
    os_entregue: 'Esta OS já foi entregue e não pode mais avançar.',
    os_cancelada: 'Esta OS está cancelada e não pode mais avançar.',
    os_arquivada: 'Esta OS está arquivada e não pode mais ser alterada.',
    os_terminal: 'Consertos entregues ou cancelados não podem mais ser alterados.',
    prazo_nao_informado: 'Informe o prazo da OS antes de iniciar a montagem.',
    transicao_concorrente: 'A OS foi atualizada por outra pessoa. Recarregue os dados antes de tentar novamente.',
    estagio_atual: 'A OS já está nesta etapa.',
    nao_encontrado: 'Esta OS não existe mais. O detalhe foi atualizado.',
    atualizacao_concorrente: 'A OS foi atualizada por outra pessoa. O detalhe foi recarregado.',
  };
  return messages[error.code] ?? 'Não foi possível atualizar a ordem de serviço.';
}

function dateForInput(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function OsDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [order, setOrder] = useState<ServiceOrder | null>(null);
  const [warranties, setWarranties] = useState<Warranty[]>([]);
  const [logs, setLogs] = useState<AuditLog[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [brokenPart, setBrokenPart] = useState<GlassesPart | null>(null);
  const [hoveredPart, setHoveredPart] = useState<GlassesPart | null>(null);
  const [intakeNotes, setIntakeNotes] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);
  const [laboratory, setLaboratory] = useState('');
  const [professional, setProfessional] = useState('');
  const [drawer, setDrawer] = useState('');
  const [expectedDate, setExpectedDate] = useState('');
  const [savingOperations, setSavingOperations] = useState(false);
  const [operationsSaved, setOperationsSaved] = useState(false);

  useSetCrumb(order?.customer?.name ? `OS · ${order.customer.name}` : undefined);

  async function reload() {
    try {
      const { serviceOrder } = await api.getServiceOrder(params.id);
      setOrder(serviceOrder);
      setBrokenPart((serviceOrder.brokenPart as GlassesPart | null) ?? null);
      setIntakeNotes(serviceOrder.notes ?? '');
      setResolutionNotes(serviceOrder.resolutionNotes ?? '');
      setLaboratory(serviceOrder.laboratory ?? '');
      setProfessional(serviceOrder.professional ?? '');
      setDrawer(serviceOrder.drawer ?? '');
      setExpectedDate(dateForInput(serviceOrder.expectedDate));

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
    if (next === 'CONFERENCIA' && !window.confirm('Confirma que a montagem foi concluída e a OS deve ir para conferência?')) return;
    if (next === 'ENTREGUE' && !window.confirm('Confirma a entrega desta OS ao cliente?')) return;
    setActionError(null);
    try {
      await api.updateServiceOrderStatus(order.id, next);
      await reload();
    } catch (err) {
      setActionError(statusErrorMessage(err));
      if (err instanceof ApiError && (err.status === 404 || err.status === 409)) await reload();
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

  async function handleSaveNotes() {
    if (!order || order.status === 'ENTREGUE' || order.status === 'CANCELADA') return;
    setActionError(null);
    setSavingNotes(true);
    setNotesSaved(false);
    try {
      await api.updateServiceOrder(order.id, {
        notes: intakeNotes.trim() || null,
        resolutionNotes: resolutionNotes.trim() || null,
        brokenPart,
      });
      setNotesSaved(true);
      await reload();
    } catch (err) {
      setActionError(statusErrorMessage(err));
      if (err instanceof ApiError && (err.status === 404 || err.status === 409)) await reload();
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleSaveOperations() {
    if (!order || order.status === 'ENTREGUE' || order.status === 'CANCELADA') return;
    setActionError(null);
    setSavingOperations(true);
    setOperationsSaved(false);
    try {
      await api.updateServiceOrder(order.id, {
        laboratory: laboratory.trim() || null,
        professional: professional.trim() || null,
        drawer: drawer.trim() || null,
        expectedDate: expectedDate ? new Date(`${expectedDate}T12:00:00`).toISOString() : null,
      });
      setOperationsSaved(true);
      await reload();
    } catch (err) {
      setActionError(statusErrorMessage(err));
      if (err instanceof ApiError && (err.status === 404 || err.status === 409)) await reload();
    } finally {
      setSavingOperations(false);
    }
  }

  async function handleCancel() {
    if (!order) return;
    if (!window.confirm('Confirma o cancelamento desta OS? Essa ação não poderá ser desfeita.')) return;
    setActionError(null);
    try {
      await api.updateServiceOrderStatus(order.id, 'CANCELADA');
      await reload();
    } catch (err) {
      setActionError(statusErrorMessage(err));
      if (err instanceof ApiError && (err.status === 404 || err.status === 409)) await reload();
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
            <span />
            <span style={{ fontSize: 11 }}>Aberta em</span>
            <b style={{ fontSize: 11 }}>{new Date(order.openedAt ?? order.createdAt).toLocaleDateString('pt-BR')}</b>
          </div>
          <div className="list-row">
            <span />
            <span style={{ fontSize: 11 }}>Previsão de entrega</span>
            <b style={{ fontSize: 11 }}>
              {order.expectedDate ? new Date(order.expectedDate).toLocaleDateString('pt-BR') : '—'}
            </b>
          </div>
          <div className="list-row">
            <span />
            <span style={{ fontSize: 11 }}>Entregue em</span>
            <b style={{ fontSize: 11 }}>
              {order.deliveredAt ? new Date(order.deliveredAt).toLocaleDateString('pt-BR') : '—'}
            </b>
          </div>
          <div className="list-row">
            <span />
            <span style={{ fontSize: 11 }}>Laboratório / profissional</span>
            <b style={{ fontSize: 11 }}>{order.laboratory ?? order.professional ?? '—'}</b>
          </div>
          <div className="list-row">
            <span />
            <span style={{ fontSize: 11 }}>Gaveta</span>
            <b style={{ fontSize: 11 }}>{order.drawer ?? '—'}</b>
          </div>
          {!isConserto && order.notes && (
            <div className="list-row">
              <span />
              <span style={{ fontSize: 11 }}>Observações</span>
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
                  <span />
                  <span style={{ fontSize: 11 }}>
                    {item.description} × {item.quantity}
                  </span>
                  <b style={{ fontSize: 11 }}>
                    {Number(item.unitPrice).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </b>
                </div>
              ))}
              {order.sale.payments?.map((p) => (
                <div className="list-row" key={p.id}>
                  <span />
                  <span style={{ fontSize: 11 }}>{PAYMENT_METHOD_LABELS[p.method] ?? p.method}</span>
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

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-title">
          <div>
            <h3>Produção óptica</h3>
            <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
              Laboratório, responsável, gaveta e prazo usados no acompanhamento desta OS.
            </p>
          </div>
          <span className={`status ${status.className}`}>{status.label}</span>
        </div>
        <div className="grid grid-2">
          <div className="field">
            <label htmlFor="os-laboratory">Laboratório</label>
            <input
              id="os-laboratory"
              className="input"
              value={laboratory}
              onChange={(event) => setLaboratory(event.target.value)}
              placeholder="Ex.: Laboratório Central"
              disabled={order.status === 'ENTREGUE' || order.status === 'CANCELADA'}
            />
          </div>
          <div className="field">
            <label htmlFor="os-professional">Responsável pela montagem</label>
            <input
              id="os-professional"
              className="input"
              value={professional}
              onChange={(event) => setProfessional(event.target.value)}
              placeholder="Nome do profissional"
              disabled={order.status === 'ENTREGUE' || order.status === 'CANCELADA'}
            />
          </div>
          <div className="field">
            <label htmlFor="os-drawer">Gaveta / localização</label>
            <input
              id="os-drawer"
              className="input"
              value={drawer}
              onChange={(event) => setDrawer(event.target.value)}
              placeholder="Ex.: G-12"
              disabled={order.status === 'ENTREGUE' || order.status === 'CANCELADA'}
            />
          </div>
          <div className="field">
            <label htmlFor="os-expected-date">Prazo de entrega</label>
            <input
              id="os-expected-date"
              className="input"
              type="date"
              value={expectedDate}
              onChange={(event) => setExpectedDate(event.target.value)}
              disabled={order.status === 'ENTREGUE' || order.status === 'CANCELADA'}
            />
          </div>
        </div>
        <div className="actions" style={{ marginLeft: 0, marginTop: 12 }}>
          {operationsSaved && <span className="status ok" style={{ marginRight: 8 }}>Salvo</span>}
          <button
            className="btn btn-primary"
            onClick={handleSaveOperations}
            disabled={savingOperations || order.status === 'ENTREGUE' || order.status === 'CANCELADA'}
          >
            {savingOperations ? 'Salvando...' : 'Salvar dados de produção'}
          </button>
        </div>
      </div>

      {isConserto && (
        <div className="grid grid-2" style={{ marginTop: 16 }}>
          <div className="card">
            <div className="card-title">
              <h3>Onde é o problema</h3>
            </div>
            <GlassesBlueprint
              value={brokenPart}
              hovered={hoveredPart}
              onHover={setHoveredPart}
              onChange={setBrokenPart}
              readOnly={order.status === 'ENTREGUE' || order.status === 'CANCELADA'}
            />
            {brokenPart && (
              <div style={{ marginTop: 8 }}>
                <span className="status attention">{GLASSES_PART_LABELS[brokenPart]}</span>
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-title">
              <h3>Observações</h3>
            </div>
            <div className="field">
              <label htmlFor="intake-notes">De quem abriu o serviço</label>
              <textarea
                id="intake-notes"
                placeholder="O que o cliente relatou / o que precisa ser feito"
                value={intakeNotes}
                onChange={(e) => setIntakeNotes(e.target.value)}
                disabled={order.status === 'ENTREGUE' || order.status === 'CANCELADA'}
              />
            </div>
            <div className="field" style={{ marginTop: 8 }}>
              <label htmlFor="resolution-notes">De quem fez e finalizou o serviço</label>
              <textarea
                id="resolution-notes"
                placeholder="O que foi feito pra resolver"
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                disabled={order.status === 'ENTREGUE' || order.status === 'CANCELADA'}
              />
            </div>
            <div className="actions" style={{ marginLeft: 0, marginTop: 10 }}>
              {notesSaved && <span className="status ok" style={{ marginRight: 8 }}>Salvo</span>}
              <button
                className="btn btn-primary"
                onClick={handleSaveNotes}
                disabled={savingNotes || order.status === 'ENTREGUE' || order.status === 'CANCELADA'}
              >
                {savingNotes ? 'Salvando...' : 'Salvar observações'}
              </button>
            </div>
          </div>
        </div>
      )}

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
                <span />
                <span style={{ fontSize: 11 }}>
                  {WARRANTY_TYPE_LABELS[w.type] ?? w.type} — {w.description}
                </span>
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
                  <span />
                  <span style={{ fontSize: 11 }}>{log.action}</span>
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
