'use client';

import { useEffect, useState } from 'react';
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

function currency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function CashUnitCard({ unitId, unitName }: { unitId: string; unitName: string }) {
  const [session, setSession] = useState<CashSession | null>(null);
  const [expected, setExpected] = useState<Record<string, number>>({});
  const [resumoPorTipo, setResumoPorTipo] = useState<CashResumoPorTipo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [showOpen, setShowOpen] = useState(false);
  const [openingAmount, setOpeningAmount] = useState('');

  const [showMovement, setShowMovement] = useState(false);
  const [movementType, setMovementType] = useState('SUPRIMENTO');
  const [movementAmount, setMovementAmount] = useState('');
  const [movementReason, setMovementReason] = useState('');

  const [showClose, setShowClose] = useState(false);
  const [counted, setCounted] = useState<Record<string, string>>({});
  const [closeNotes, setCloseNotes] = useState('');

  async function reload() {
    try {
      const res = await api.getCurrentCashSession(unitId);
      setSession(res.session);
      setExpected(res.expectedByMethod ?? {});
      setResumoPorTipo(res.resumoPorTipo ?? null);
    } catch {
      setError('Não foi possível carregar o caixa desta unidade.');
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
      setShowOpen(false);
      reload();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para abrir o caixa.');
      } else {
        setError('Não foi possível abrir o caixa.');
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
      await api.addCashMovement(session.id, movementType, Number(movementAmount) || 0, movementReason || undefined);
      setMovementAmount('');
      setMovementReason('');
      setShowMovement(false);
      reload();
    } catch {
      setError('Não foi possível registrar a movimentação.');
    } finally {
      setLoading(false);
    }
  }

  // Só o dinheiro físico precisa ser contado à mão — as outras formas o sistema já confirmou
  // (cartão/pix/etc. não passam pela gaveta). Pré-preenchemos com o valor esperado, e o operador
  // só ajusta se perceber alguma diferença de verdade.
  function openCloseTray() {
    const initial: Record<string, string> = {};
    for (const method of METHODS) {
      if (method === 'DINHEIRO') continue;
      const exp = expected[method] ?? 0;
      if (exp > 0) initial[method] = String(exp);
    }
    setCounted(initial);
    setCloseNotes('');
    setShowClose(true);
  }

  const visibleMethods = METHODS.filter((m) => m === 'DINHEIRO' || (expected[m] ?? 0) > 0);

  const divergenceTotal = METHODS.reduce((sum, method) => {
    const countedValue = Number(counted[method]) || 0;
    const expectedValue = expected[method] ?? 0;
    return sum + (countedValue - expectedValue);
  }, 0);
  const hasDivergence = Math.abs(divergenceTotal) > 0.01;

  async function handleClose(event: React.FormEvent) {
    event.preventDefault();
    if (!session) return;
    setError(null);
    setLoading(true);
    try {
      const payload = METHODS.map((method) => ({ method, amount: Number(counted[method]) || 0 }));
      await api.closeCashSession(session.id, payload, closeNotes || undefined);
      setShowClose(false);
      setCounted({});
      setCloseNotes('');
      reload();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'justificativa_obrigatoria') {
        setError('Há divergência entre o valor contado e o esperado. Informe uma justificativa para fechar o caixa.');
      } else {
        setError('Não foi possível fechar o caixa.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div className="card-title">
        <h3>{unitName}</h3>
        {session ? <span className="status ok">Caixa aberto</span> : <span className="status attention">Caixa fechado</span>}
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}

      {!session ? (
        <>
          <p className="muted" style={{ fontSize: 13, margin: '4px 0 12px' }}>
            Nenhum caixa aberto nesta unidade. Abra informando quanto tem em dinheiro na gaveta pra começar o dia.
          </p>
          {showOpen ? (
            <form onSubmit={handleOpen} className="item-row-grid" style={{ '--item-cols': '1fr auto auto' } as React.CSSProperties}>
              <div className="field">
                <label>Valor de abertura (dinheiro na gaveta)</label>
                <input
                  autoFocus
                  type="number"
                  step="0.01"
                  required
                  value={openingAmount}
                  onChange={(e) => setOpeningAmount(e.target.value)}
                />
              </div>
              <button className="btn btn-secondary" type="button" style={{ width: 'auto' }} onClick={() => setShowOpen(false)}>
                Cancelar
              </button>
              <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: 'auto' }}>
                {loading ? 'Abrindo...' : 'Confirmar abertura'}
              </button>
            </form>
          ) : (
            <button className="btn btn-primary" onClick={() => setShowOpen(true)} style={{ width: 'auto' }}>
              <OptiCoreIcon name="cash" size={16} aria-hidden="true" /> Abrir caixa
            </button>
          )}
        </>
      ) : (
        <>
          <div style={{ fontSize: 13, marginBottom: 8 }} className="muted">
            Aberto por {session.openedBy?.name} em {new Date(session.openedAt).toLocaleString('pt-BR')} · valor inicial{' '}
            {currency(Number(session.openingAmount))}
          </div>

          {resumoPorTipo && (
            <div className="grid grid-2" style={{ marginBottom: 12 }}>
              <div className="card" style={{ boxShadow: 'none', border: '1px solid var(--border)', padding: 10 }}>
                <small className="muted">Vendas de loja</small>
                <h3 style={{ margin: '4px 0 0', fontSize: 15 }}>{currency(resumoPorTipo.VENDA.total)}</h3>
              </div>
              <div className="card" style={{ boxShadow: 'none', border: '1px solid var(--border)', padding: 10 }}>
                <small className="muted">Vendas de conserto</small>
                <h3 style={{ margin: '4px 0 0', fontSize: 15 }}>{currency(resumoPorTipo.CONSERTO.total)}</h3>
              </div>
            </div>
          )}

          {session.movements && session.movements.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <small className="muted">Sangrias e suprimentos de hoje</small>
              {session.movements.map((m) => (
                <div key={m.id} style={{ fontSize: 12, display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
                  <span>
                    {m.type === 'SUPRIMENTO' ? '↑ Suprimento' : '↓ Sangria'}
                    {m.reason ? ` · ${m.reason}` : ''}
                  </span>
                  <b>{currency(Number(m.amount))}</b>
                </div>
              ))}
            </div>
          )}

          {!showMovement && !showClose && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
              <button className="btn btn-secondary" onClick={() => setShowMovement(true)}>
                <OptiCoreIcon name="cash" size={16} aria-hidden="true" /> Sangria / suprimento
              </button>
              <button className="btn btn-primary" onClick={openCloseTray}>
                Fechar caixa
              </button>
            </div>
          )}

          {showMovement && (
            <form
              onSubmit={handleAddMovement}
              className="card"
              style={{ boxShadow: 'none', border: '1px solid var(--border)', marginTop: 8 }}
            >
              <div className="card-title">
                <h3 style={{ fontSize: 13 }}>Registrar sangria ou suprimento</h3>
              </div>
              <div className="item-row-grid" style={{ '--item-cols': '1fr 1fr 1fr' } as React.CSSProperties}>
                <div className="field">
                  <label>Tipo</label>
                  <select value={movementType} onChange={(e) => setMovementType(e.target.value)}>
                    <option value="SUPRIMENTO">Suprimento (entrada)</option>
                    <option value="SANGRIA">Sangria (saída)</option>
                  </select>
                </div>
                <div className="field">
                  <label>Valor</label>
                  <input
                    autoFocus
                    type="number"
                    step="0.01"
                    required
                    value={movementAmount}
                    onChange={(e) => setMovementAmount(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Motivo (opcional)</label>
                  <input value={movementReason} onChange={(e) => setMovementReason(e.target.value)} />
                </div>
              </div>
              <div className="actions" style={{ marginLeft: 0, marginTop: 8 }}>
                <button className="btn btn-secondary" type="button" onClick={() => setShowMovement(false)}>
                  Cancelar
                </button>
                <button className="btn btn-primary" type="submit" disabled={loading}>
                  {loading ? 'Registrando...' : 'Registrar'}
                </button>
              </div>
            </form>
          )}

          {showClose && (
            <form onSubmit={handleClose} className="card" style={{ boxShadow: 'none', border: '1px solid var(--border)', marginTop: 8 }}>
              <div className="card-title">
                <h3 style={{ fontSize: 13 }}>Conferência de fechamento</h3>
              </div>
              <p className="muted" style={{ fontSize: 12, margin: '0 0 10px' }}>
                Só o <b>dinheiro</b> precisa ser contado na gaveta — as outras formas o sistema já confirmou sozinho.
                Ajuste algum valor abaixo só se notar uma diferença de verdade (ex.: máquina de cartão com erro).
              </p>
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Forma</th>
                      <th>Sistema calculou</th>
                      <th>Você contou</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleMethods.map((method) => (
                      <tr key={method}>
                        <td>
                          {METHOD_LABELS[method]}
                          {method === 'DINHEIRO' && (
                            <span className="status attention" style={{ marginLeft: 6, fontSize: 9 }}>
                              contar
                            </span>
                          )}
                        </td>
                        <td>{currency(expected[method] ?? 0)}</td>
                        <td style={{ maxWidth: 140 }}>
                          <input
                            className="input"
                            type="number"
                            step="0.01"
                            autoFocus={method === 'DINHEIRO'}
                            placeholder={method === 'DINHEIRO' ? '0,00' : undefined}
                            value={counted[method] ?? ''}
                            onChange={(e) => setCounted((prev) => ({ ...prev, [method]: e.target.value }))}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div
                className="card"
                style={{
                  boxShadow: 'none',
                  marginTop: 12,
                  padding: 12,
                  background: hasDivergence ? 'rgba(201, 94, 94, 0.08)' : 'rgba(46, 139, 104, 0.08)',
                  border: `1px solid ${hasDivergence ? 'var(--danger)' : 'var(--success)'}`,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: hasDivergence ? 'var(--danger)' : 'var(--success)' }}>
                    {hasDivergence ? 'Há divergência' : 'Confere ✓'}
                  </span>
                  <b style={{ fontSize: 16, color: hasDivergence ? 'var(--danger)' : 'var(--success)' }}>
                    {currency(divergenceTotal)}
                  </b>
                </div>
              </div>

              {hasDivergence && (
                <div className="field" style={{ marginTop: 12 }}>
                  <label>Justificativa da divergência (obrigatória)</label>
                  <textarea
                    autoFocus
                    required
                    placeholder="Ex.: troco emprestado pra outra unidade, erro de máquina, etc."
                    value={closeNotes}
                    onChange={(e) => setCloseNotes(e.target.value)}
                  />
                </div>
              )}

              <div className="actions" style={{ marginLeft: 0, marginTop: 12 }}>
                <button className="btn btn-secondary" type="button" onClick={() => setShowClose(false)}>
                  Cancelar
                </button>
                <button className="btn btn-primary" type="submit" disabled={loading}>
                  {loading ? 'Fechando...' : 'Confirmar fechamento'}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}

function HistoricoCaixa() {
  const [sessions, setSessions] = useState<CashSession[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listCashSessions()
      .then((r) => setSessions(r.sessions))
      .catch(() => setError('Não foi possível carregar o histórico de caixa.'));
  }, []);

  if (error) return <div className="auth-error">{error}</div>;
  if (sessions.length === 0) {
    return (
      <div className="card">
        <EmptyState illustration="no-data" title="Nenhuma sessão de caixa ainda" description="O histórico aparece aqui após a primeira abertura." />
      </div>
    );
  }

  return (
    <div className="card table-card">
      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th>Status</th>
              <th>Abertura</th>
              <th>Fechamento</th>
              <th>Valor inicial</th>
              <th>Divergência</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => {
              const divergence = s.divergenceTotal !== null && s.divergenceTotal !== undefined ? Number(s.divergenceTotal) : null;
              return (
                <tr key={s.id}>
                  <td>
                    <span className={`status ${s.status === 'ABERTO' ? 'ok' : 'info'}`}>
                      {s.status === 'ABERTO' ? 'Aberto' : 'Fechado'}
                    </span>
                  </td>
                  <td>
                    {new Date(s.openedAt).toLocaleString('pt-BR')} · {s.openedBy?.name ?? '—'}
                  </td>
                  <td>{s.closedAt ? new Date(s.closedAt).toLocaleString('pt-BR') : '—'}</td>
                  <td>{currency(Number(s.openingAmount))}</td>
                  <td>
                    {divergence === null ? (
                      '—'
                    ) : (
                      <span style={{ color: Math.abs(divergence) > 0.01 ? 'var(--danger)' : 'var(--success)', fontWeight: 700 }}>
                        {currency(divergence)}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function CaixaPage() {
  const me = useMe();
  const units = me.memberships.map((m) => m.unit);
  const [view, setView] = useState<'atual' | 'historico'>('atual');

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Caixa</h1>
          <p>Abertura, sangria, suprimento e fechamento com conferência por forma de pagamento</p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <span className={`chip ${view === 'atual' ? 'active' : ''}`} onClick={() => setView('atual')}>
          Sessão atual
        </span>
        <span className={`chip ${view === 'historico' ? 'active' : ''}`} onClick={() => setView('historico')}>
          Histórico
        </span>
      </div>

      {view === 'historico' ? (
        <HistoricoCaixa />
      ) : units.length === 0 ? (
        <div className="card">
          <EmptyState illustration="no-data" title="Nenhuma unidade disponível" description="Cadastre uma unidade para abrir o caixa." />
        </div>
      ) : (
        units.map((u) => <CashUnitCard key={u.id} unitId={u.id} unitName={u.name} />)
      )}
    </>
  );
}
