'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  api, ApiError,
  type FinanceReconciliation,
  type FinanceReconciliationFilters,
  type PaymentRefund,
  type ReconciliationPayment,
  type RefundKind,
  type RefundablePaymentMethod,
} from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

const PAGE_SIZE = 50;
const PAYMENT_METHODS: { value: RefundablePaymentMethod; label: string }[] = [
  { value: 'PIX', label: 'PIX' },
  { value: 'DINHEIRO', label: 'Dinheiro' },
  { value: 'CARTAO_CREDITO', label: 'Cartão de crédito' },
  { value: 'CARTAO_DEBITO', label: 'Cartão de débito' },
  { value: 'BOLETO', label: 'Boleto' },
];

type ActionKind = 'refund' | 'reconcile-payment' | 'reconcile-refund' | 'void-refund';
type ActionDraft = {
  kind: ActionKind;
  entityId: string;
  unitId: string;
  label: string;
  originalAmount: number;
  maxAmount: number;
  idempotencyKey: string;
  amount: string;
  method: RefundablePaymentMethod;
  refundKind: RefundKind;
  occurredAt: string;
  reason: string;
  reference: string;
  confirmed: boolean;
  attempted: boolean;
};

const currency = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dateTimeFormatter = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Fortaleza', dateStyle: 'short', timeStyle: 'short',
});
const formatDateTime = (value: string | null) => value ? dateTimeFormatter.format(new Date(value)) : '—';

function businessMonth() {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit' }).formatToParts(new Date());
  return `${parts.find((part) => part.type === 'year')?.value}-${parts.find((part) => part.type === 'month')?.value}`;
}

function localDateTime() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function methodLabel(value: string) {
  return PAYMENT_METHODS.find((method) => method.value === value)?.label ?? value;
}

function actionError(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Não foi possível concluir a ação. Confira a conexão e tente novamente com os mesmos dados.';
  if (error.status === 403) return 'Você não tem permissão para alterar a conciliação desta unidade.';
  if (error.code === 'valor_excede_pagamento') return 'O valor excede o saldo disponível para devolução. Atualize a lista antes de tentar novamente.';
  if (error.code === 'chave_idempotencia_conflitante') return 'Este formulário já foi usado com outros dados. Confira os lançamentos e inicie um novo formulário somente se não houver duplicidade.';
  if (error.code === 'conflito_concorrente' || error.code === 'conciliacao_conflitante' || error.code === 'anulacao_conflitante') {
    return 'Os dados mudaram enquanto você trabalhava. Atualize a lista e confira a referência antes de repetir.';
  }
  if (error.code === 'estorno_em_caixa_fechado') return 'O registro pertence a um caixa fechado e não pode ser anulado aqui. Solicite um ajuste auditado ao responsável financeiro.';
  if (error.code === 'estorno_conciliado') return 'Uma devolução já conciliada manualmente não pode ser anulada.';
  if (error.code === 'pagamento_nao_elegivel') return 'Este pagamento não é elegível para registrar devolução.';
  if (error.code === 'estorno_anulado') return 'Esta devolução já foi anulada. Atualize a lista.';
  if (error.status === 404) return 'O lançamento não foi encontrado ou você não tem acesso a ele. Atualize a lista.';
  if (error.status === 400) return 'Confira valor, data, motivo e referência antes de tentar novamente.';
  return 'Não foi possível concluir a ação. Confira o lançamento e tente novamente com os mesmos dados.';
}

export default function ConciliacaoPage() {
  const me = useMe();
  const viewUnits = me.memberships.filter((membership) => membership.permissions.includes('financial.view')).map((membership) => membership.unit);
  const manageUnitIds = new Set(me.memberships.filter((membership) => membership.permissions.includes('financial.manage')).map((membership) => membership.unit.id));
  const [mode, setMode] = useState<'month' | 'unresolved'>('unresolved');
  const [month, setMonth] = useState(businessMonth);
  const [unitId, setUnitId] = useState('');
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState<FinanceReconciliation | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionErrorMessage, setActionErrorMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [draft, setDraft] = useState<ActionDraft | null>(null);
  const [pending, setPending] = useState(false);
  const requestSequence = useRef(0);
  const mutationLock = useRef(false);
  const formHeading = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async (filters: FinanceReconciliationFilters) => {
    const sequence = ++requestSequence.current;
    setLoading(true);
    setLoadError(null);
    setData(null);
    try {
      const result = await api.getFinanceReconciliation(filters);
      if (requestSequence.current === sequence) setData(result);
    } catch (error) {
      if (requestSequence.current === sequence) {
        setLoadError(error instanceof ApiError && error.status === 403
          ? 'Você não tem permissão para consultar a conciliação desta unidade.'
          : 'Não foi possível carregar a conciliação. Tente atualizar a lista.');
      }
    } finally {
      if (requestSequence.current === sequence) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (viewUnits.length === 0) return;
    void load({ mode, month: mode === 'month' ? month : undefined, unitId: unitId || undefined, limit: PAGE_SIZE, offset });
    // Os campos acima são a identidade do filtro; a lista de permissões vem do contexto de sessão.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, month, unitId, offset, load]);

  useEffect(() => {
    if (draft) formHeading.current?.focus();
  }, [draft?.kind, draft?.entityId]);

  function changeFilter(next: { mode?: 'month' | 'unresolved'; month?: string; unitId?: string }) {
    if (pending) return;
    if (next.month === '') return;
    if (draft?.attempted && !window.confirm('A tentativa anterior pode ter sido registrada. Confira a lista antes de iniciar outra. Trocar o filtro e abandonar a chave atual?')) return;
    setDraft(null);
    setActionErrorMessage(null);
    setSuccess(null);
    setOffset(0);
    if (next.mode !== undefined) setMode(next.mode);
    if (next.month !== undefined) setMonth(next.month);
    if (next.unitId !== undefined) setUnitId(next.unitId);
  }

  function startPaymentAction(kind: 'refund' | 'reconcile-payment', payment: ReconciliationPayment) {
    if (pending || !manageUnitIds.has(payment.unitId)) return;
    if (draft?.attempted && draft.kind === kind && draft.entityId === payment.id) {
      formHeading.current?.focus();
      return;
    }
    if (draft?.attempted && !window.confirm('A tentativa anterior pode ter sido registrada. Confira a lista antes de iniciar outra. Abandonar a chave atual?')) return;
    setActionErrorMessage(null);
    setSuccess(null);
    setDraft({
      kind, entityId: payment.id, unitId: payment.unitId,
      label: `Pagamento da venda ${payment.saleId.slice(0, 8)}`,
      originalAmount: payment.amount, maxAmount: payment.remainingRefundable,
      idempotencyKey: crypto.randomUUID(), amount: payment.remainingRefundable.toFixed(2),
      method: payment.method, refundKind: 'DEVOLUCAO', occurredAt: localDateTime(),
      reason: '', reference: '', confirmed: false, attempted: false,
    });
  }

  function startRefundAction(kind: 'reconcile-refund' | 'void-refund', refund: PaymentRefund) {
    if (pending || !manageUnitIds.has(refund.unitId)) return;
    if (draft?.attempted && draft.kind === kind && draft.entityId === refund.id) {
      formHeading.current?.focus();
      return;
    }
    if (draft?.attempted && !window.confirm('A tentativa anterior pode ter sido registrada. Confira a lista antes de iniciar outra. Abandonar a chave atual?')) return;
    setActionErrorMessage(null);
    setSuccess(null);
    setDraft({
      kind, entityId: refund.id, unitId: refund.unitId,
      label: `${refund.kind === 'ESTORNO' ? 'Estorno' : 'Devolução'} ${refund.id.slice(0, 8)}`,
      originalAmount: refund.amount, maxAmount: refund.amount,
      idempotencyKey: crypto.randomUUID(), amount: refund.amount.toFixed(2),
      method: refund.method, refundKind: refund.kind, occurredAt: localDateTime(),
      reason: '', reference: kind === 'void-refund' ? refund.reference ?? '' : '', confirmed: false, attempted: false,
    });
  }

  function closeDraft() {
    if (pending) return;
    if (draft?.attempted && !window.confirm('A tentativa pode ter sido registrada. Confira a lista antes de abrir um formulário com nova chave. Fechar mesmo assim?')) return;
    setDraft(null);
    setActionErrorMessage(null);
  }

  async function submitAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !draft.confirmed || mutationLock.current) return;
    if (!manageUnitIds.has(draft.unitId)) {
      setActionErrorMessage('Você não tem permissão para alterar a conciliação desta unidade.');
      return;
    }
    const reference = draft.reference.trim();
    const reason = draft.reason.trim();
    const amount = Number(draft.amount);
    if (draft.kind === 'refund') {
      if (!Number.isFinite(amount) || amount <= 0 || Math.abs(Math.round(amount * 100) - amount * 100) > 0.000001 || amount > draft.maxAmount) {
        setActionErrorMessage('Informe um valor positivo, com até duas casas decimais, que não exceda o disponível.');
        return;
      }
      const occurrenceTime = new Date(draft.occurredAt).getTime();
      if (reason.length < 3 || !reference || !Number.isFinite(occurrenceTime) || occurrenceTime > Date.now()) {
        setActionErrorMessage('Informe motivo, referência e data válida de uma devolução já concluída.');
        return;
      }
    } else if (draft.kind === 'void-refund' ? reason.length < 3 : !reference) {
      setActionErrorMessage(draft.kind === 'void-refund' ? 'Informe um motivo específico para a anulação.' : 'Informe a referência da conferência manual.');
      return;
    }

    mutationLock.current = true;
    setPending(true);
    setActionErrorMessage(null);
    setSuccess(null);
    setDraft((current) => current ? { ...current, attempted: true } : current);
    try {
      if (draft.kind === 'refund') {
        await api.registerPaymentRefund(draft.entityId, {
          idempotencyKey: draft.idempotencyKey, amount, method: draft.method, kind: draft.refundKind,
          occurredAt: new Date(draft.occurredAt).toISOString(), reason, reference,
        });
      } else if (draft.kind === 'reconcile-payment') {
        await api.reconcilePayment(draft.entityId, reference);
      } else if (draft.kind === 'reconcile-refund') {
        await api.reconcilePaymentRefund(draft.entityId, reference);
      } else {
        await api.voidPaymentRefund(draft.entityId, reason);
      }
      setDraft(null);
      setSuccess(draft.kind === 'refund'
        ? 'Devolução já realizada fora do sistema: registro lançado. Faça a conciliação manual quando conferir o comprovante.'
        : draft.kind === 'void-refund'
          ? 'Registro interno anulado. Isso não desfez nenhuma devolução externa.'
          : 'Conferência manual registrada. Nenhuma operação bancária foi executada.');
      await load({ mode, month: mode === 'month' ? month : undefined, unitId: unitId || undefined, limit: PAGE_SIZE, offset });
    } catch (error) {
      setActionErrorMessage(actionError(error));
    } finally {
      mutationLock.current = false;
      setPending(false);
    }
  }

  const paymentActions = (payment: ReconciliationPayment) => {
    if (!manageUnitIds.has(payment.unitId)) return <span className="muted">Somente leitura</span>;
    return <div className="recon-actions">
      {payment.sale.status === 'CANCELADA' && payment.remainingRefundable > 0 && (
        <button type="button" className="btn btn-secondary" disabled={pending} onClick={() => startPaymentAction('refund', payment)}>Registrar devolução</button>
      )}
      {payment.reconciliation.status === 'PENDENTE' && (
        <button type="button" className="btn btn-secondary" disabled={pending} onClick={() => startPaymentAction('reconcile-payment', payment)}>Conferir recebimento</button>
      )}
    </div>;
  };

  const refundActions = (refund: PaymentRefund) => {
    if (!manageUnitIds.has(refund.unitId) || refund.status === 'ANULADO') return <span className="muted">—</span>;
    return <div className="recon-actions">
      {refund.reconciliation.status === 'PENDENTE' && (
        <>
          <button type="button" className="btn btn-secondary" disabled={pending} onClick={() => startRefundAction('reconcile-refund', refund)}>Conferir devolução</button>
          <button type="button" className="btn btn-danger" disabled={pending} onClick={() => startRefundAction('void-refund', refund)}>Anular registro</button>
        </>
      )}
    </div>;
  };

  if (viewUnits.length === 0) {
    return <div className="card" role="alert">Você não tem permissão para consultar a conciliação financeira.</div>;
  }

  const paymentCount = data?.pagination.paymentTotalCount ?? 0;
  const refundCount = data?.pagination.refundTotalCount ?? 0;
  const canNext = Boolean(data && (offset + PAGE_SIZE < paymentCount || offset + PAGE_SIZE < refundCount));

  return (
    <div className="recon-page">
      <div className="page-head">
        <div>
          <Link className="recon-back" href="/dashboard/financeiro"><OptiCoreIcon name="arrow-left" size={16} aria-hidden="true" /> Financeiro</Link>
          <h1>Conciliação manual</h1>
          <p>Confira recebimentos e registre devoluções já realizadas fora do OptiCore.</p>
        </div>
      </div>

      <div className="card recon-intro">
        <OptiCoreIcon name="info" size={19} aria-hidden="true" />
        <p><strong>Este módulo não movimenta dinheiro.</strong> “Lançado” é um registro interno; “conferido manualmente” significa que uma pessoa informou uma referência de conferência. Nem isso nem o botão de devolução comprovam liquidação bancária. O pagamento original e o faturamento da venda permanecem no histórico.</p>
      </div>

      <div className="card recon-filters" aria-label="Filtros da conciliação">
        <div className="recon-tabs" role="group" aria-label="Escopo da conciliação">
          <button type="button" className={mode === 'unresolved' ? 'recon-tab active' : 'recon-tab'} aria-pressed={mode === 'unresolved'} disabled={pending} onClick={() => changeFilter({ mode: 'unresolved' })}>Pendências de canceladas</button>
          <button type="button" className={mode === 'month' ? 'recon-tab active' : 'recon-tab'} aria-pressed={mode === 'month'} disabled={pending} onClick={() => changeFilter({ mode: 'month' })}>Movimentação do mês</button>
        </div>
        <div className="recon-filter-fields">
          {mode === 'month' && <div className="field"><label htmlFor="recon-month">Mês do lançamento</label><input id="recon-month" type="month" value={month} disabled={pending} onChange={(event) => changeFilter({ month: event.target.value })} /></div>}
          {viewUnits.length > 1 && <div className="field"><label htmlFor="recon-unit">Unidade</label><select id="recon-unit" value={unitId} disabled={pending} onChange={(event) => changeFilter({ unitId: event.target.value })}><option value="">Todas as unidades permitidas</option>{viewUnits.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}</select></div>}
          <button type="button" className="btn btn-secondary" disabled={loading || pending} onClick={() => void load({ mode, month: mode === 'month' ? month : undefined, unitId: unitId || undefined, limit: PAGE_SIZE, offset })}>Atualizar lista</button>
        </div>
        <p className="recon-note">{mode === 'month'
          ? 'Pagamentos pelo mês do recebimento; devoluções pelo mês do registro interno, não pela data em que o dinheiro saiu.'
          : 'Pagamentos de vendas canceladas que ainda têm valor sem devolução registrada ou conferência manual pendente, mesmo de meses anteriores.'}</p>
      </div>

      {success && <div className="card recon-success" role="status"><OptiCoreIcon name="check" size={18} aria-hidden="true" /> {success}</div>}
      {loadError && <div className="auth-error" role="alert">{loadError} <button type="button" className="btn-link" onClick={() => void load({ mode, month: mode === 'month' ? month : undefined, unitId: unitId || undefined, limit: PAGE_SIZE, offset })}>Tentar novamente</button></div>}
      {loading && <div className="card recon-loading" role="status">Carregando lançamentos...</div>}

      {draft && <section className="card recon-form-card" aria-labelledby="recon-form-title" aria-busy={pending}>
        <div className="recon-form-head">
          <div>
            <h2 id="recon-form-title" tabIndex={-1} ref={formHeading}>
              {draft.kind === 'refund' ? 'Registrar devolução já realizada' : draft.kind === 'void-refund' ? 'Anular registro interno' : draft.kind === 'reconcile-payment' ? 'Conferir recebimento manualmente' : 'Conferir devolução manualmente'}
            </h2>
            <p>{draft.label} · valor original {currency(draft.originalAmount)}{draft.kind === 'void-refund' && draft.reference ? ` · referência do registro: ${draft.reference}` : ''}</p>
          </div>
          <button type="button" className="btn btn-secondary" disabled={pending} onClick={closeDraft}>Fechar</button>
        </div>
        {actionErrorMessage && <div className="auth-error" role="alert">{actionErrorMessage}{draft.attempted && <span> Repetir mantém a mesma chave e os mesmos dados.</span>}</div>}
        <form onSubmit={submitAction}>
          {draft.kind === 'refund' && <div className="recon-form-grid">
            <div className="field"><label htmlFor="refund-amount">Valor já devolvido</label><input id="refund-amount" type="number" min="0.01" max={draft.maxAmount} step="0.01" required value={draft.amount} disabled={pending || draft.attempted} onChange={(event) => setDraft((current) => current ? { ...current, amount: event.target.value } : current)} /><small>Disponível para registrar: {currency(draft.maxAmount)}</small></div>
            <div className="field"><label htmlFor="refund-kind">Tipo</label><select id="refund-kind" value={draft.refundKind} disabled={pending || draft.attempted} onChange={(event) => setDraft((current) => current ? { ...current, refundKind: event.target.value as RefundKind } : current)}><option value="DEVOLUCAO">Devolução</option><option value="ESTORNO">Estorno</option></select></div>
            <div className="field"><label htmlFor="refund-method">Meio usado fora do sistema</label><select id="refund-method" value={draft.method} disabled={pending || draft.attempted} onChange={(event) => setDraft((current) => current ? { ...current, method: event.target.value as RefundablePaymentMethod } : current)}>{PAYMENT_METHODS.map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}</select></div>
            <div className="field"><label htmlFor="refund-date">Quando a devolução ocorreu</label><input id="refund-date" type="datetime-local" required max={localDateTime()} value={draft.occurredAt} disabled={pending || draft.attempted} onChange={(event) => setDraft((current) => current ? { ...current, occurredAt: event.target.value } : current)} /></div>
          </div>}
          <div className="recon-form-grid">
            {(draft.kind === 'refund' || draft.kind === 'void-refund') && <div className="field"><label htmlFor="recon-reason">Motivo específico</label><textarea id="recon-reason" required minLength={3} maxLength={500} value={draft.reason} disabled={pending || draft.attempted} onChange={(event) => setDraft((current) => current ? { ...current, reason: event.target.value } : current)} placeholder={draft.kind === 'void-refund' ? 'Por que este registro interno deve ser anulado?' : 'Por que o valor foi devolvido?'} /></div>}
            {draft.kind !== 'void-refund' && <div className="field"><label htmlFor="recon-reference">Referência do comprovante ou conferência</label><input id="recon-reference" required maxLength={200} value={draft.reference} disabled={pending || draft.attempted} onChange={(event) => setDraft((current) => current ? { ...current, reference: event.target.value } : current)} placeholder="Ex.: ID do estorno ou referência do extrato" /><small>Registre um identificador concreto; não informe dados bancários completos.</small></div>}
          </div>
          <label className="recon-confirm"><input type="checkbox" checked={draft.confirmed} disabled={pending} onChange={(event) => setDraft((current) => current ? { ...current, confirmed: event.target.checked } : current)} /><span>{draft.kind === 'refund'
            ? 'Confirmo que o valor acima já foi devolvido externamente. Este botão apenas registra o fato no OptiCore e não envia dinheiro.'
            : draft.kind === 'void-refund'
              ? 'Confirmo que quero anular somente este registro interno. A anulação não reverte uma devolução externa.'
              : 'Confirmo que conferi manualmente o comprovante ou extrato indicado. Isto não confirma liquidação bancária automática.'}</span></label>
          <div className="recon-form-actions"><button type="submit" className={draft.kind === 'void-refund' ? 'btn btn-danger' : 'btn btn-primary'} disabled={pending || !draft.confirmed}>{pending ? 'Registrando...' : draft.attempted ? 'Repetir com a mesma chave' : draft.kind === 'refund' ? 'Lançar devolução já feita' : draft.kind === 'void-refund' ? 'Anular registro interno' : 'Registrar conferência manual'}</button><button type="button" className="btn btn-secondary" disabled={pending} onClick={closeDraft}>Cancelar</button></div>
        </form>
      </section>}

      {data?.summary && <div className="recon-metrics" aria-label="Resumo dos lançamentos do mês">
        <div className="card"><span>Pagamentos originais</span><strong>{currency(data.summary.paymentsRegistered)}</strong></div>
        <div className="card"><span>Devoluções ativas lançadas</span><strong>{currency(data.summary.refundsRegisteredActive)}</strong></div>
        <div className="card"><span>Líquido registrado</span><strong>{currency(data.summary.netRegistered)}</strong></div>
      </div>}

      {data && (data.pagination.truncated || data.totalCountIsExact === false) && (
        <div className="card recon-warning" role="status">
          A busca de pendências atingiu o limite de {data.pagination.scanLimit ?? 'varredura'} pagamentos cancelados. A contagem abaixo é parcial; filtre por unidade ou consulte o responsável financeiro para uma revisão completa.
        </div>
      )}

      {data && <>
        <section className="card recon-section" aria-labelledby="recon-payments-title">
          <div className="recon-section-head"><div><h2 id="recon-payments-title">Recebimentos originais</h2><p>{paymentCount} pagamento(s) no filtro. Registrar devolução não altera o valor original nem o faturamento da venda.</p></div></div>
          {data.payments.length === 0 ? <p className="recon-empty">Nenhum recebimento neste filtro.</p> : <>
            <div className="recon-table-wrap"><table className="table recon-table"><thead><tr><th>Venda / cliente</th><th>Recebimento original</th><th>Devolução lançada</th><th>Por devolver</th><th>Conciliação manual</th><th>Ações</th></tr></thead><tbody>{data.payments.map((payment) => <tr key={payment.id}>
              <td><Link href={`/dashboard/vendas/${payment.saleId}`}>Venda {payment.saleId.slice(0, 8)}</Link><span>{payment.sale.customer.name} · {payment.saleType === 'CONSERTO' ? 'Conserto' : 'Óculos/lentes'}</span>{payment.sale.status === 'CANCELADA' && <em>Venda cancelada</em>}</td>
              <td><strong>{currency(payment.amount)}</strong><span>{methodLabel(payment.method)} · {formatDateTime(payment.createdAt)}</span></td>
              <td>{currency(payment.activeRefundAmount)}<span>{payment.activeRefundAmount > 0 ? 'Registro separado do original' : 'Nenhuma lançada'}</span></td>
              <td>{payment.sale.status === 'CANCELADA' ? <><strong>{currency(payment.remainingRefundable)}</strong><span>{payment.remainingRefundable > 0 ? 'Pendente de devolução' : 'Valor devolvido registrado'}</span></> : <span>Não se aplica</span>}</td>
              <td><span className={`status ${payment.reconciliation.status === 'CONCILIADO' ? 'ok' : 'attention'}`}>{payment.reconciliation.status === 'CONCILIADO' ? 'Conferido manualmente' : 'Lançado · não conferido'}</span><span>{payment.reconciliation.reference ?? 'Sem referência de conferência'}</span></td>
              <td>{paymentActions(payment)}</td>
            </tr>)}</tbody></table></div>
            <div className="recon-mobile-list">{data.payments.map((payment) => <article className="recon-mobile-card" key={payment.id}>
              <div className="recon-mobile-head"><strong>{payment.sale.customer.name}</strong><Link href={`/dashboard/vendas/${payment.saleId}`}>Venda {payment.saleId.slice(0, 8)}</Link></div>
              <p>{payment.saleType === 'CONSERTO' ? 'Conserto' : 'Óculos/lentes'} · {payment.sale.status === 'CANCELADA' ? 'Venda cancelada' : 'Venda ativa'} · {formatDateTime(payment.createdAt)}</p>
              <dl><div><dt>Recebimento original</dt><dd>{currency(payment.amount)} · {methodLabel(payment.method)}</dd></div><div><dt>Devolução lançada</dt><dd>{currency(payment.activeRefundAmount)}</dd></div>{payment.sale.status === 'CANCELADA' && <div><dt>Pendente de devolução</dt><dd>{currency(payment.remainingRefundable)}</dd></div>}</dl>
              <div className="recon-mobile-status"><span className={`status ${payment.reconciliation.status === 'CONCILIADO' ? 'ok' : 'attention'}`}>{payment.reconciliation.status === 'CONCILIADO' ? 'Conferido manualmente' : 'Lançado · não conferido'}</span>{payment.reconciliation.reference && <small>{payment.reconciliation.reference}</small>}</div>
              {paymentActions(payment)}
            </article>)}</div>
          </>}
        </section>

        <section className="card recon-section" aria-labelledby="recon-refunds-title">
          <div className="recon-section-head"><div><h2 id="recon-refunds-title">Devoluções e estornos lançados</h2><p>{refundCount} registro(s) no filtro. “Conciliado” aqui significa conferido manualmente, não uma transferência feita pelo OptiCore.</p></div></div>
          {data.refunds.length === 0 ? <p className="recon-empty">Nenhuma devolução lançada neste filtro.</p> : <>
            <div className="recon-table-wrap"><table className="table recon-table"><thead><tr><th>Registro / venda</th><th>Valor devolvido</th><th>Quando</th><th>Situação</th><th>Conciliação manual</th><th>Ações</th></tr></thead><tbody>{data.refunds.map((refund) => <tr key={refund.id}>
              <td><strong>{refund.kind === 'ESTORNO' ? 'Estorno' : 'Devolução'} {refund.id.slice(0, 8)}</strong><span>{refund.saleId ? <Link href={`/dashboard/vendas/${refund.saleId}`}>Venda {refund.saleId.slice(0, 8)}</Link> : `Pagamento ${refund.paymentId.slice(0, 8)}`}</span><span>{refund.reason}</span></td>
              <td><strong>{currency(refund.amount)}</strong><span>{methodLabel(refund.method)}</span></td>
              <td><span>Ocorrência: {formatDateTime(refund.occurredAt)}</span><span>Lançamento: {formatDateTime(refund.createdAt)}</span></td>
              <td><span className={`status ${refund.status === 'ANULADO' ? 'critical' : 'info'}`}>{refund.status === 'ANULADO' ? 'Registro anulado' : 'Devolução lançada'}</span>{refund.voidReason && <span>Motivo: {refund.voidReason}</span>}</td>
              <td><span className={`status ${refund.reconciliation.status === 'CONCILIADO' ? 'ok' : 'attention'}`}>{refund.status === 'ANULADO' ? 'Não se aplica' : refund.reconciliation.status === 'CONCILIADO' ? 'Conferido manualmente' : 'Não conferido'}</span><span>{refund.reconciliation.reference ?? refund.reference ?? 'Sem referência'}</span></td>
              <td>{refundActions(refund)}</td>
            </tr>)}</tbody></table></div>
            <div className="recon-mobile-list">{data.refunds.map((refund) => <article className="recon-mobile-card" key={refund.id}>
              <div className="recon-mobile-head"><strong>{refund.kind === 'ESTORNO' ? 'Estorno' : 'Devolução'} {refund.id.slice(0, 8)}</strong>{refund.saleId && <Link href={`/dashboard/vendas/${refund.saleId}`}>Venda {refund.saleId.slice(0, 8)}</Link>}</div>
              <p>{refund.reason}</p><dl><div><dt>Valor devolvido</dt><dd>{currency(refund.amount)} · {methodLabel(refund.method)}</dd></div><div><dt>Data externa</dt><dd>{formatDateTime(refund.occurredAt)}</dd></div><div><dt>Data do registro</dt><dd>{formatDateTime(refund.createdAt)}</dd></div></dl>
              <div className="recon-mobile-status"><span className={`status ${refund.status === 'ANULADO' ? 'critical' : refund.reconciliation.status === 'CONCILIADO' ? 'ok' : 'attention'}`}>{refund.status === 'ANULADO' ? 'Registro anulado' : refund.reconciliation.status === 'CONCILIADO' ? 'Conferido manualmente' : 'Devolução lançada · não conferida'}</span><small>{refund.reconciliation.reference ?? refund.reference ?? 'Sem referência'}</small></div>
              {refundActions(refund)}
            </article>)}</div>
          </>}
        </section>

        <div className="recon-pagination"><span>Página {Math.floor(offset / PAGE_SIZE) + 1} · {paymentCount} recebimento(s), {refundCount} devolução(ões)</span><div><button type="button" className="btn btn-secondary" disabled={loading || pending || offset === 0} onClick={() => setOffset((value) => Math.max(0, value - PAGE_SIZE))}>Anterior</button><button type="button" className="btn btn-secondary" disabled={loading || pending || !canNext} onClick={() => setOffset((value) => value + PAGE_SIZE)}>Próxima</button></div></div>
      </>}

      <style>{`
        .recon-page { display: grid; gap: 16px; }
        .recon-back { display: inline-flex; align-items: center; gap: 6px; margin-bottom: 8px; color: var(--green-900); font-size: 13px; font-weight: 700; text-decoration: none; }
        .recon-intro { display: flex; align-items: flex-start; gap: 12px; background: var(--teal-100); border-color: var(--border); }
        .recon-intro svg { flex: 0 0 auto; color: var(--green-900); }
        .recon-intro p { margin: 0; font-size: 13px; line-height: 1.55; }
        .recon-tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
        .recon-tab { min-height: 44px; border: 1px solid var(--border); border-radius: 10px; padding: 8px 13px; background: white; color: var(--green-900); font: inherit; font-weight: 700; cursor: pointer; }
        .recon-tab.active { background: var(--green-900); color: white; border-color: var(--green-900); }
        .recon-tab:disabled { opacity: .6; cursor: not-allowed; }
        .recon-filter-fields { display: flex; align-items: end; gap: 12px; flex-wrap: wrap; }
        .recon-filter-fields .field { min-width: 180px; }
        .recon-filter-fields .btn { min-height: 43px; }
        .recon-note { margin: 12px 0 0; color: var(--muted); font-size: 13px; line-height: 1.5; }
        .recon-success { display: flex; gap: 10px; align-items: center; border-color: var(--teal-500); color: var(--green-900); font-size: 13px; }
        .recon-warning { border-color: var(--border); background: var(--teal-100); color: var(--green-900); font-size: 13px; line-height: 1.5; }
        .recon-loading, .recon-empty { color: var(--muted); font-size: 14px; }
        .recon-form-card { border-color: var(--teal-500); }
        .recon-form-head { display: flex; justify-content: space-between; gap: 16px; align-items: start; margin-bottom: 16px; }
        .recon-form-head h2, .recon-section h2 { margin: 0; color: var(--green-900); font-size: 19px; }
        .recon-form-head p, .recon-section-head p { margin: 5px 0 0; color: var(--muted); font-size: 13px; line-height: 1.5; }
        .recon-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin-bottom: 14px; }
        .recon-form-grid .field { min-width: 0; }
        .recon-form-grid .field label { font-size: 13px; }
        .recon-form-grid .field input, .recon-form-grid .field select, .recon-form-grid .field textarea { min-height: 44px; font-size: 16px; }
        .recon-form-grid .field small { display: block; margin-top: 5px; color: var(--muted); font-size: 12px; }
        .recon-confirm { display: flex; align-items: flex-start; gap: 10px; padding: 12px; border: 1px solid var(--border); border-radius: 12px; background: var(--teal-100); font-size: 13px; line-height: 1.5; cursor: pointer; }
        .recon-confirm input { width: 20px; height: 20px; flex: 0 0 auto; margin: 0; accent-color: var(--green-900); }
        .recon-form-actions { display: flex; gap: 10px; margin-top: 15px; flex-wrap: wrap; }
        .recon-form-actions .btn, .recon-actions .btn { min-height: 44px; }
        .recon-metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
        .recon-metrics .card span { display: block; color: var(--muted); font-size: 12px; }
        .recon-metrics .card strong { display: block; margin-top: 6px; color: var(--green-900); font-size: 20px; font-variant-numeric: tabular-nums; }
        .recon-section { padding: 0; overflow: hidden; }
        .recon-section-head { padding: 18px 18px 14px; border-bottom: 1px solid var(--border); }
        .recon-empty { padding: 18px; margin: 0; }
        .recon-table-wrap { overflow-x: auto; }
        .recon-table { min-width: 1020px; font-size: 12px; }
        .recon-table td { vertical-align: top; line-height: 1.4; }
        .recon-table td strong, .recon-table td span, .recon-table td em { display: block; }
        .recon-table td strong { font-size: 12px; font-variant-numeric: tabular-nums; }
        .recon-table td span, .recon-table td em { margin-top: 4px; color: var(--muted); font-size: 11px; font-style: normal; overflow-wrap: anywhere; }
        .recon-table td .status { display: inline-block; margin: 0; font-size: 11px; }
        .recon-table td a, .recon-mobile-card a { color: var(--green-900); font-weight: 700; }
        .recon-actions { display: flex; flex-wrap: wrap; gap: 7px; }
        .recon-actions .btn { font-size: 11px; padding: 8px 10px; }
        .recon-mobile-list { display: none; }
        .recon-pagination { display: flex; align-items: center; justify-content: space-between; gap: 12px; color: var(--muted); font-size: 13px; }
        .recon-pagination div { display: flex; gap: 8px; }
        @media (max-width: 760px) {
          .recon-page { gap: 12px; }
          .recon-intro { padding: 14px; }
          .recon-filter-fields .field { width: 100%; }
          .recon-filter-fields .btn { width: 100%; }
          .recon-form-grid, .recon-metrics { grid-template-columns: 1fr; }
          .recon-form-head { flex-direction: column; }
          .recon-form-actions .btn { width: 100%; }
          .recon-table-wrap { display: none; }
          .recon-mobile-list { display: grid; gap: 12px; padding: 12px; }
          .recon-mobile-card { border: 1px solid var(--border); border-radius: 13px; padding: 14px; background: white; min-width: 0; }
          .recon-mobile-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; flex-wrap: wrap; }
          .recon-mobile-card p { color: var(--muted); font-size: 12px; line-height: 1.5; margin: 6px 0 12px; overflow-wrap: anywhere; }
          .recon-mobile-card dl { display: grid; gap: 8px; margin: 0; }
          .recon-mobile-card dl div { display: flex; justify-content: space-between; gap: 8px; border-top: 1px solid var(--border); padding-top: 8px; }
          .recon-mobile-card dt { color: var(--muted); font-size: 12px; }
          .recon-mobile-card dd { margin: 0; text-align: right; font-size: 12px; font-weight: 700; font-variant-numeric: tabular-nums; }
          .recon-mobile-status { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin: 12px 0; }
          .recon-mobile-status .status { white-space: normal; line-height: 1.35; font-size: 12px; }
          .recon-mobile-status small { overflow-wrap: anywhere; color: var(--muted); }
          .recon-actions .btn { flex: 1 1 130px; }
          .recon-pagination { align-items: stretch; flex-direction: column; }
          .recon-pagination div .btn { flex: 1; }
        }
      `}</style>
    </div>
  );
}
