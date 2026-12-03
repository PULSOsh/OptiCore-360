'use client';

import { useEffect, useMemo, useState } from 'react';
import { api, ApiError, type CashSession, type CashResumoPorTipo } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { EmptyState } from '@/lib/brand/EmptyState';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

const METHOD_LABELS: Record<string, string> = {
  DINHEIRO: 'Dinheiro',
  CARTAO_CREDITO: 'Cartão de crédito',
  CARTAO_DEBITO: 'Cartão de débito',
  PIX: 'Pix',
  CREDIARIO: 'Crediário',
  BOLETO: 'Boleto',
};

const METHODS = Object.keys(METHOD_LABELS);
const CASH_METHODS = METHODS.filter((method) => method !== 'CREDIARIO');
const AUTOMATIC_METHODS = CASH_METHODS.filter((method) => method !== 'DINHEIRO');

function currency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function dateTime(value: string | null | undefined) {
  if (!value) return '—';
  return new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

function paymentBreakdown(summary: CashResumoPorTipo['VENDA'] | undefined) {
  if (!summary) return 'Carregando...';
  const entries = Object.entries(summary.porMetodo)
    .filter(([, amount]) => amount > 0)
    .map(([method, amount]) => `${METHOD_LABELS[method] ?? method}: ${currency(amount)}`);
  return entries.length > 0 ? entries.join(' · ') : 'Nenhum recebimento nesta sessão';
}

function CashUnitCard({ unitId, unitName }: { unitId: string; unitName: string }) {
  const [session, setSession] = useState<CashSession | null>(null);
  const [expected, setExpected] = useState<Record<string, number>>({});
  const [resumoPorTipo, setResumoPorTipo] = useState<CashResumoPorTipo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(true);
  const [initialLoadComplete, setInitialLoadComplete] = useState(false);

  const [panel, setPanel] = useState<'open' | 'movement' | 'close' | 'assisted-close' | null>(null);
  const [openingAmount, setOpeningAmount] = useState('');

  const [movementType, setMovementType] = useState('SUPRIMENTO');
  const [movementAmount, setMovementAmount] = useState('');
  const [movementReason, setMovementReason] = useState('');

  const [countedCash, setCountedCash] = useState('');
  const [closeNotes, setCloseNotes] = useState('');
  const [assistedConfirmed, setAssistedConfirmed] = useState(false);
  const cancelledPaymentCount = (resumoPorTipo?.VENDA.cancelledCount ?? 0) + (resumoPorTipo?.CONSERTO.cancelledCount ?? 0);
  const cancelledPaymentAmount = (resumoPorTipo?.VENDA.cancelledAmount ?? 0) + (resumoPorTipo?.CONSERTO.cancelledAmount ?? 0);

  async function reload() {
    setRefreshing(true);
    try {
      const res = await api.getCurrentCashSession(unitId);
      setSession(res.session);
      setExpected(res.expectedByMethod ?? {});
      setResumoPorTipo(res.resumoPorTipo ?? null);
      setError(null);
      setInitialLoadComplete(true);
    } catch {
      setError('Não foi possível carregar o caixa desta unidade. Tente atualizar a página.');
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleOpen(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.openCashSession(unitId, Number(openingAmount) || 0);
      setOpeningAmount('');
      setPanel(null);
      await reload();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para abrir o caixa desta unidade.');
      } else if (err instanceof ApiError && err.code === 'caixa_ja_aberto') {
        setError('Este caixa já foi aberto por outra pessoa. Atualizei a situação para você.');
        await reload();
      } else {
        setError('Não foi possível abrir o caixa. Confira o valor inicial e tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleAddMovement(event: React.FormEvent) {
    event.preventDefault();
    if (!session) return;
    setError(null);
    setLoading(true);
    try {
      await api.addCashMovement(session.id, movementType, Number(movementAmount) || 0, movementReason.trim() || undefined);
      setMovementAmount('');
      setMovementReason('');
      setPanel(null);
      await reload();
    } catch (err) {
      if (err instanceof ApiError && (err.code === 'caixa_fechado' || err.code === 'caixa_ja_fechado')) {
        setPanel(null);
        setError('Este caixa foi fechado por outra pessoa. Atualizei a situação para você.');
        await reload();
      } else {
        setError('Não foi possível registrar o movimento. Confira o valor e tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  }

  const openTooLong = Boolean(session && Date.now() - new Date(session.openedAt).getTime() > 24 * 60 * 60 * 1000);

  function openClosePanel() {
    setCountedCash(String(expected.DINHEIRO ?? 0));
    setCloseNotes('');
    setAssistedConfirmed(false);
    setError(null);
    setPanel(openTooLong ? 'assisted-close' : 'close');
  }

  const expectedCash = expected.DINHEIRO ?? 0;
  const openingAmountNumber = Number(session?.openingAmount ?? 0);
  const movementIn = sum((session?.movements ?? []).filter((movement) => movement.type === 'SUPRIMENTO').map((movement) => Number(movement.amount)));
  const movementOut = sum((session?.movements ?? []).filter((movement) => movement.type === 'SANGRIA').map((movement) => Number(movement.amount)));
  const movementNet = movementIn - movementOut;
  const cashSales = expectedCash - openingAmountNumber - movementNet;
  const otherSales = sum(AUTOMATIC_METHODS.map((method) => expected[method] ?? 0));
  const receivedTotal = cashSales + otherSales;
  const grossReceivedTotal = (resumoPorTipo?.VENDA.total ?? 0) + (resumoPorTipo?.CONSERTO.total ?? 0);
  const refundedTotal = (resumoPorTipo?.VENDA.refunded ?? 0) + (resumoPorTipo?.CONSERTO.refunded ?? 0);
  const countedCashNumber = Number(countedCash) || 0;
  const divergenceTotal = countedCashNumber - expectedCash;
  const hasDivergence = Math.abs(divergenceTotal) > 0.01;
  const automaticMethodsWithValue = AUTOMATIC_METHODS.filter((method) => (expected[method] ?? 0) > 0);

  async function handleClose(event: React.FormEvent) {
    event.preventDefault();
    if (!session) return;
    setError(null);
    setLoading(true);
    try {
      await api.closeCashSession(
        session.id,
        CASH_METHODS.map((method) => ({ method, amount: method === 'DINHEIRO' ? countedCashNumber : expected[method] ?? 0 })),
        closeNotes.trim() || undefined,
      );
      setPanel(null);
      setCountedCash('');
      setCloseNotes('');
      await reload();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'justificativa_obrigatoria') {
        setError('O valor contado está diferente do sistema. Explique a diferença para concluir o fechamento.');
      } else if (err instanceof ApiError && err.code === 'fechamento_assistido_obrigatorio') {
        setAssistedConfirmed(false);
        setPanel('assisted-close');
        setError('Este caixa passou de 24 horas. Use o fechamento assistido para preservar os valores históricos.');
      } else if (err instanceof ApiError && err.code === 'caixa_ja_fechado') {
        setPanel(null);
        setError('Este caixa já foi fechado por outra pessoa. Atualizei a situação para você.');
        await reload();
      } else {
        setError('Não foi possível fechar o caixa. Atualize a tela e tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleAssistedClose(event: React.FormEvent) {
    event.preventDefault();
    if (!session || !assistedConfirmed) return;
    setError(null);
    setLoading(true);
    try {
      await api.assistedCloseCashSession(session.id);
      setPanel(null);
      setAssistedConfirmed(false);
      await reload();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'caixa_nao_antigo') {
        setPanel('close');
        setError('Este caixa ainda não passou de 24 horas. Faça a conferência normal.');
      } else if (err instanceof ApiError && err.code === 'caixa_ja_fechado') {
        setPanel(null);
        setError('Este caixa já foi fechado por outra pessoa. Atualizei a situação para você.');
        await reload();
      } else {
        setError('Não foi possível concluir o fechamento assistido. Atualize a tela e tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="cash-unit-card" aria-labelledby={`cash-unit-${unitId}`}>
      <div className="cash-unit-head">
        <div>
          <h2 id={`cash-unit-${unitId}`}>{unitName}</h2>
          <p>
            {session
              ? `Aberto por ${session.openedBy?.name ?? 'equipe'} em ${dateTime(session.openedAt)}`
              : 'Nenhuma sessão aberta nesta unidade'}
          </p>
        </div>
        <span className={`status ${session ? (openTooLong ? 'attention' : 'ok') : 'attention'}`}>
          {session ? (openTooLong ? 'Fechamento pendente' : 'Caixa aberto') : 'Caixa fechado'}
        </span>
      </div>

      {error && <div className="auth-error cash-error" role="alert">{error}</div>}

      {session && openTooLong && (
        <div className="auth-error" style={{ marginBottom: 16 }} role="status">
          Este caixa está aberto há mais de 24 horas. O fechamento assistido exige sua confirmação e preserva os valores históricos sem recalculá-los.
        </div>
      )}

      {refreshing && !initialLoadComplete ? (
        <div className="cash-loading" role="status">Carregando situação do caixa…</div>
      ) : error && !session ? (
        <div className="cash-closed-state cash-load-error">
          <div>
            <strong>Não foi possível consultar este caixa</strong>
            <p>Por segurança, a abertura fica bloqueada até confirmar a situação atual da unidade.</p>
          </div>
          <button className="btn btn-secondary" type="button" onClick={reload} disabled={refreshing}>
            {refreshing ? 'Consultando…' : 'Tentar novamente'}
          </button>
        </div>
      ) : !session ? (
        <div className="cash-closed-state">
          <div>
            <strong>Comece o movimento do dia</strong>
            <p>Informe apenas o dinheiro que já está na gaveta. A partir da abertura, o sistema acompanha as vendas desta unidade.</p>
          </div>
          {panel !== 'open' && (
            <button className="btn btn-primary" type="button" onClick={() => setPanel('open')}>
              <OptiCoreIcon name="cash" size={16} aria-hidden="true" /> Abrir caixa
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="cash-balance-banner">
            <div>
              <span>Saldo esperado em dinheiro</span>
              <strong className="sensitive-value">{currency(expectedCash)}</strong>
              <small>Valor que deve estar na gaveta agora</small>
            </div>
            <div className="cash-balance-meta">
              <span>Valor inicial</span>
              <b className="sensitive-value">{currency(openingAmountNumber)}</b>
            </div>
          </div>

          <div className="cash-summary-grid" aria-label={`Resumo do caixa de ${unitName}`}>
            <div className="cash-summary-item">
              <span>Líquido registrado no caixa</span>
              <strong className="sensitive-value">{currency(receivedTotal)}</strong>
              <small className="sensitive-value">{currency(grossReceivedTotal)} em pagamentos − {currency(refundedTotal)} em devoluções</small>
            </div>
            <div className="cash-summary-item">
              <span>Dinheiro líquido esperado</span>
              <strong className="sensitive-value">{currency(cashSales)}</strong>
              <small>Pagamentos em espécie menos devoluções em espécie</small>
            </div>
            <div className="cash-summary-item">
              <span>Movimentos</span>
              <strong className={`${movementNet < 0 ? 'cash-negative ' : ''}sensitive-value`}>{currency(movementNet)}</strong>
              <small className="sensitive-value">{movementIn > 0 || movementOut > 0 ? `${currency(movementIn)} em suprimentos · ${currency(movementOut)} em sangrias` : 'Nenhum registrado'}</small>
            </div>
          </div>

          <div className="cash-origin-breakdown" aria-label={`Recebimentos por origem de ${unitName}`}>
            <div className="cash-origin-heading">
              <div>
                <h3>Pagamentos brutos por origem</h3>
                <p>Devoluções são mostradas separadamente e abatidas apenas do líquido.</p>
              </div>
            </div>
            <div className="cash-origin-grid">
              <div className="cash-origin-card optical">
                <div><span>Óculos e lentes</span><small className="sensitive-value">{paymentBreakdown(resumoPorTipo?.VENDA)}</small></div>
                <strong className="sensitive-value">{currency(resumoPorTipo?.VENDA.total ?? 0)}</strong>
                <small className="sensitive-value">Devoluções: {currency(resumoPorTipo?.VENDA.refunded ?? 0)} · líquido: {currency(resumoPorTipo?.VENDA.netTotal ?? 0)}</small>
              </div>
              <div className="cash-origin-card repair">
                <div><span>Consertos</span><small className="sensitive-value">{paymentBreakdown(resumoPorTipo?.CONSERTO)}</small></div>
                <strong className="sensitive-value">{currency(resumoPorTipo?.CONSERTO.total ?? 0)}</strong>
                <small className="sensitive-value">Devoluções: {currency(resumoPorTipo?.CONSERTO.refunded ?? 0)} · líquido: {currency(resumoPorTipo?.CONSERTO.netTotal ?? 0)}</small>
              </div>
            </div>
            {cancelledPaymentCount > 0 && (
              <p className="muted" role="status" style={{ margin: '10px 0 0', fontSize: 12 }}>
                <strong className="sensitive-value">{currency(cancelledPaymentAmount)}</strong> em {cancelledPaymentCount} pagamento(s) de operações canceladas estão incluídos nos pagamentos brutos deste caixa. Confira se a devolução já foi registrada na conciliação manual.
              </p>
            )}
          </div>

          {session.movements && session.movements.length > 0 && (
            <div className="cash-movement-list">
              <div className="cash-section-heading">
                <div>
                  <h3>Movimentos registrados</h3>
                  <p>Entradas e retiradas feitas fora das vendas.</p>
                </div>
                <span>{session.movements.length} registro{session.movements.length === 1 ? '' : 's'}</span>
              </div>
              {session.movements.map((movement) => (
                <div key={movement.id} className="cash-movement-row">
                  <span className={`cash-movement-dot ${movement.type === 'SUPRIMENTO' ? 'in' : 'out'}`} aria-hidden="true" />
                  <div>
                    <strong>{movement.type === 'SUPRIMENTO' ? 'Suprimento' : 'Sangria'}</strong>
                    <small>{movement.reason || 'Sem motivo informado'} · {dateTime(movement.createdAt)}</small>
                  </div>
                  <b className={`${movement.type === 'SUPRIMENTO' ? 'cash-positive' : 'cash-negative'} sensitive-value`}>
                    {movement.type === 'SUPRIMENTO' ? '+' : '−'} {currency(Number(movement.amount))}
                  </b>
                </div>
              ))}
            </div>
          )}

          {panel === null && (
            <div className="cash-action-bar">
              <button className="btn btn-secondary" type="button" onClick={() => setPanel('movement')}>
                <OptiCoreIcon name="cash" size={16} aria-hidden="true" /> Registrar movimento
              </button>
              <button className="btn btn-primary" type="button" onClick={openClosePanel}>
                {openTooLong ? 'Revisar fechamento assistido' : 'Conferir e fechar caixa'}
              </button>
            </div>
          )}

          {panel === 'movement' && (
            <form onSubmit={handleAddMovement} className="cash-form">
              <div className="cash-form-heading">
                <div>
                  <h3>Registrar movimento</h3>
                  <p>Use para colocar ou retirar dinheiro da gaveta sem criar uma venda.</p>
                </div>
                <button className="btn-link" type="button" onClick={() => setPanel(null)}>Voltar</button>
              </div>
              <div className="cash-movement-choice" role="radiogroup" aria-label="Tipo de movimento">
                <button type="button" className={movementType === 'SUPRIMENTO' ? 'selected in' : 'in'} onClick={() => setMovementType('SUPRIMENTO')} role="radio" aria-checked={movementType === 'SUPRIMENTO'}>
                  <strong>Suprimento</strong>
                  <span>Entrar dinheiro na gaveta</span>
                </button>
                <button type="button" className={movementType === 'SANGRIA' ? 'selected out' : 'out'} onClick={() => setMovementType('SANGRIA')} role="radio" aria-checked={movementType === 'SANGRIA'}>
                  <strong>Sangria</strong>
                  <span>Retirar dinheiro da gaveta</span>
                </button>
              </div>
              <div className="cash-form-grid">
                <div className="field">
                  <label htmlFor={`movement-amount-${unitId}`}>Valor</label>
                  <input id={`movement-amount-${unitId}`} autoFocus type="number" min="0.01" step="0.01" required value={movementAmount} onChange={(event) => setMovementAmount(event.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor={`movement-reason-${unitId}`}>Motivo <span>(recomendado)</span></label>
                  <input id={`movement-reason-${unitId}`} value={movementReason} placeholder={movementType === 'SUPRIMENTO' ? 'Ex.: troco inicial' : 'Ex.: retirada para depósito'} onChange={(event) => setMovementReason(event.target.value)} />
                </div>
              </div>
              <div className="cash-form-actions">
                <button className="btn btn-secondary" type="button" onClick={() => setPanel(null)}>Cancelar</button>
                <button className="btn btn-primary" type="submit" disabled={loading}>{loading ? 'Registrando…' : `Registrar ${movementType === 'SUPRIMENTO' ? 'suprimento' : 'sangria'}`}</button>
              </div>
            </form>
          )}

          {panel === 'assisted-close' && (
            <form onSubmit={handleAssistedClose} className="cash-form cash-close-form">
              <div className="cash-form-heading">
                <div>
                  <h3>Fechamento assistido</h3>
                  <p>Este caixa está aberto há mais de 24 horas e precisa de uma confirmação explícita.</p>
                </div>
                <button className="btn-link" type="button" onClick={() => setPanel(null)}>Voltar</button>
              </div>

              <div className="cash-close-step">
                <div className="cash-close-step-number">!</div>
                <div>
                  <strong>Preservar os valores históricos</strong>
                  <span>O sistema vai apenas encerrar a sessão. Não vai recalcular nem alterar valor inicial, recebimentos, conferência ou divergência.</span>
                </div>
              </div>

              <label className="cash-assisted-confirmation">
                <input type="checkbox" required checked={assistedConfirmed} onChange={(event) => setAssistedConfirmed(event.target.checked)} />
                <span>Conferi a situação deste caixa e autorizo o fechamento assistido sem informar novos valores.</span>
              </label>

              <div className="cash-form-actions">
                <button className="btn btn-secondary" type="button" onClick={() => setPanel(null)}>Cancelar</button>
                <button className="btn btn-primary" type="submit" disabled={loading || !assistedConfirmed}>{loading ? 'Fechando…' : 'Confirmar fechamento assistido'}</button>
              </div>
            </form>
          )}

          {panel === 'close' && (
            <form onSubmit={handleClose} className="cash-form cash-close-form">
              <div className="cash-form-heading">
                <div>
                  <h3>Conferir e fechar caixa</h3>
                  <p>O fechamento é simples: confira o dinheiro físico e revise os demais recebimentos.</p>
                </div>
                <button className="btn-link" type="button" onClick={() => setPanel(null)}>Voltar</button>
              </div>

              <div className="cash-close-step">
                <div className="cash-close-step-number">1</div>
                <div>
                  <strong>Conte o dinheiro da gaveta</strong>
                  <span>Inclua notas e moedas. O sistema espera <span className="sensitive-value">{currency(expectedCash)}</span>.</span>
                </div>
                <div className="field">
                  <label htmlFor={`counted-cash-${unitId}`}>Valor contado</label>
                  <input id={`counted-cash-${unitId}`} autoFocus type="number" min="0" step="0.01" required value={countedCash} onChange={(event) => setCountedCash(event.target.value)} />
                </div>
              </div>

              <div className="cash-close-step">
                <div className="cash-close-step-number">2</div>
                <div className="cash-close-automatic">
                  <strong>Outros meios conferidos pelo sistema</strong>
                  <span>Pix, cartões e boleto não precisam ser contados na gaveta.</span>
                  {automaticMethodsWithValue.length > 0 ? (
                    <div className="cash-automatic-list">
                      {automaticMethodsWithValue.map((method) => (
                        <div key={method}><span>{METHOD_LABELS[method]}</span><b className="sensitive-value">{currency(expected[method] ?? 0)}</b></div>
                      ))}
                    </div>
                  ) : (
                    <small>Nenhum recebimento em outros meios nesta sessão.</small>
                  )}
                </div>
              </div>

              <div className={`cash-divergence ${hasDivergence ? 'has-difference' : 'matches'}`} aria-live="polite">
                <div>
                  <span>{hasDivergence ? 'Diferença encontrada' : 'Conferência pronta'}</span>
                  <strong className={hasDivergence ? 'sensitive-value' : undefined}>{hasDivergence ? currency(divergenceTotal) : 'Tudo confere'}</strong>
                </div>
                <small>{hasDivergence ? 'Informe o motivo abaixo para fechar.' : 'O valor contado está igual ao esperado.'}</small>
              </div>

              {hasDivergence && (
                <div className="field">
                  <label htmlFor={`close-notes-${unitId}`}>Motivo da diferença</label>
                  <textarea id={`close-notes-${unitId}`} autoFocus required placeholder="Ex.: diferença de troco, erro de máquina ou retirada não registrada" value={closeNotes} onChange={(event) => setCloseNotes(event.target.value)} />
                </div>
              )}

              <div className="cash-form-actions">
                <button className="btn btn-secondary" type="button" onClick={() => setPanel(null)}>Cancelar</button>
                <button className="btn btn-primary" type="submit" disabled={loading}>{loading ? 'Fechando…' : 'Confirmar fechamento'}</button>
              </div>
            </form>
          )}
        </>
      )}

      {panel === 'open' && !session && (
        <form onSubmit={handleOpen} className="cash-form cash-opening-form">
          <div className="cash-form-heading">
            <div>
              <h3>Abrir caixa</h3>
              <p>Informe o valor em dinheiro que já está na gaveta antes da primeira venda.</p>
            </div>
            <button className="btn-link" type="button" onClick={() => setPanel(null)}>Cancelar</button>
          </div>
          <div className="cash-opening-field field">
            <label htmlFor={`opening-amount-${unitId}`}>Dinheiro inicial na gaveta</label>
            <div className="cash-money-input">
              <span>R$</span>
              <input id={`opening-amount-${unitId}`} autoFocus type="number" min="0" step="0.01" required value={openingAmount} onChange={(event) => setOpeningAmount(event.target.value)} />
            </div>
            <small>Esse valor não é uma venda; ele será o ponto de partida da conferência.</small>
          </div>
          <div className="cash-form-actions">
            <button className="btn btn-secondary" type="button" onClick={() => setPanel(null)}>Cancelar</button>
            <button className="btn btn-primary" type="submit" disabled={loading}>{loading ? 'Abrindo…' : 'Abrir caixa para hoje'}</button>
          </div>
        </form>
      )}
    </section>
  );
}

function HistoricoCaixa() {
  const [sessions, setSessions] = useState<CashSession[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'TODOS' | 'ABERTO' | 'FECHADO'>('TODOS');
  const [unitFilter, setUnitFilter] = useState('TODAS');

  async function loadHistory() {
    setLoading(true);
    try {
      const response = await api.listCashSessions();
      setSessions(response.sessions);
      setError(null);
    } catch {
      setError('Não foi possível carregar o histórico de caixa. Atualize a página e tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHistory();
  }, []);

  const units = useMemo(() => Array.from(new Map(sessions.map((session) => [session.unitId, session.unit?.name ?? session.unitId])).entries()), [sessions]);
  const filteredSessions = sessions.filter((session) => {
    const matchesStatus = statusFilter === 'TODOS' || session.status === statusFilter;
    const matchesUnit = unitFilter === 'TODAS' || session.unitId === unitFilter;
    return matchesStatus && matchesUnit;
  });

  if (loading) return <div className="card cash-loading" role="status">Carregando histórico…</div>;
  if (error) return <div className="auth-error" role="alert">{error} <button className="btn-link" type="button" onClick={loadHistory}>Tentar novamente</button></div>;
  if (sessions.length === 0) {
    return <div className="card"><EmptyState illustration="no-data" title="Nenhum fechamento registrado" description="O histórico aparece aqui depois que uma unidade abrir o caixa pela primeira vez." /></div>;
  }

  return (
    <section className="cash-history">
      <div className="cash-history-head">
        <div><h2>Histórico de caixas</h2><p>Consulte aberturas, fechamentos e diferenças das últimas sessões.</p></div>
        <span>{filteredSessions.length} sessão{filteredSessions.length === 1 ? '' : 'ões'}</span>
      </div>
      <div className="cash-history-filters" aria-label="Filtros do histórico">
        <div className="cash-filter-group" role="group" aria-label="Filtrar por status">
          {(['TODOS', 'ABERTO', 'FECHADO'] as const).map((status) => (
            <button key={status} className={statusFilter === status ? 'active' : ''} type="button" aria-pressed={statusFilter === status} onClick={() => setStatusFilter(status)}>{status === 'TODOS' ? 'Todos' : status === 'ABERTO' ? 'Em aberto' : 'Fechados'}</button>
          ))}
        </div>
        {units.length > 1 && (
          <label className="cash-unit-filter"><span>Unidade</span><select value={unitFilter} onChange={(event) => setUnitFilter(event.target.value)}><option value="TODAS">Todas as unidades</option>{units.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        )}
      </div>
      {filteredSessions.length === 0 ? (
        <div className="cash-history-empty">Nenhuma sessão corresponde aos filtros escolhidos.</div>
      ) : (
        <div className="table-scroll">
          <table className="table cash-history-table">
            <thead><tr><th>Unidade</th><th>Status</th><th>Abertura</th><th>Fechamento</th><th>Valor inicial</th><th>Diferença</th></tr></thead>
            <tbody>
              {filteredSessions.map((session) => {
                const divergence = session.divergenceTotal !== null && session.divergenceTotal !== undefined ? Number(session.divergenceTotal) : null;
                return (
                  <tr key={session.id}>
                    <td><strong>{session.unit?.name ?? 'Unidade'}</strong><small>{session.openedBy?.name ?? '—'}</small></td>
                    <td><span className={`status ${session.status === 'ABERTO' ? 'ok' : 'info'}`}>{session.status === 'ABERTO' ? 'Em aberto' : 'Fechado'}</span></td>
                    <td>{dateTime(session.openedAt)}</td><td>{dateTime(session.closedAt)}</td><td className="sensitive-value">{currency(Number(session.openingAmount))}</td>
                    <td>{divergence === null ? '—' : <span className={`${Math.abs(divergence) > 0.01 ? 'cash-negative' : 'cash-positive'} sensitive-value`}>{currency(divergence)}</span>}{session.divergenceNotes && <small className="cash-history-note">{session.divergenceNotes}</small>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function CaixaPage() {
  const me = useMe();
  const units = me.memberships.map((membership) => membership.unit);
  const [view, setView] = useState<'atual' | 'historico'>('atual');

  return (
    <>
      <div className="page-head cash-page-head"><div><h1>Caixa da loja</h1><p>Abra, acompanhe e feche o movimento de cada unidade em poucos passos.</p></div></div>
      <div className="cash-view-tabs" role="tablist" aria-label="Visão do caixa">
        <button className={view === 'atual' ? 'active' : ''} type="button" role="tab" aria-selected={view === 'atual'} onClick={() => setView('atual')}>Caixas em andamento</button>
        <button className={view === 'historico' ? 'active' : ''} type="button" role="tab" aria-selected={view === 'historico'} onClick={() => setView('historico')}>Histórico de fechamentos</button>
      </div>
      {view === 'historico' ? <HistoricoCaixa /> : units.length === 0 ? <div className="card"><EmptyState illustration="no-data" title="Nenhuma unidade disponível" description="Cadastre uma unidade para abrir o caixa." /></div> : <div className="cash-unit-list">{units.map((unit) => <CashUnitCard key={unit.id} unitId={unit.id} unitName={unit.name} />)}</div>}
    </>
  );
}
