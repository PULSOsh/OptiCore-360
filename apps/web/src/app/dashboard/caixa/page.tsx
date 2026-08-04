'use client';

import { useEffect, useState } from 'react';
import { api, ApiError, type CashSession, type CashResumoPorTipo } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { EmptyState } from '@/lib/brand/EmptyState';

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

  const divergenceTotal = METHODS.reduce((sum, method) => {
    const countedValue = Number(counted[method]) || 0;
    const expectedValue = expected[method] ?? 0;
    return sum + (countedValue - expectedValue);
  }, 0);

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
        <form onSubmit={handleOpen} className="item-row-grid" style={{ '--item-cols': '1fr auto' } as React.CSSProperties}>
          <div className="field">
            <label>Valor de abertura</label>
            <input
              type="number"
              step="0.01"
              required
              value={openingAmount}
              onChange={(e) => setOpeningAmount(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: 'auto' }}>
            Abrir caixa
          </button>
        </form>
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

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            <button className="btn-link" onClick={() => setShowMovement((v) => !v)}>
              {showMovement ? 'cancelar' : '+ suprimento/sangria'}
            </button>
            <button className="btn-link" onClick={() => setShowClose((v) => !v)}>
              {showClose ? 'cancelar fechamento' : 'fechar caixa'}
            </button>
          </div>

          {showMovement && (
            <form
              onSubmit={handleAddMovement}
              className="item-row-grid"
              style={{ '--item-cols': '1fr 1fr 1fr auto', marginBottom: 16 } as React.CSSProperties}
            >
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
                  type="number"
                  step="0.01"
                  required
                  value={movementAmount}
                  onChange={(e) => setMovementAmount(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Motivo</label>
                <input value={movementReason} onChange={(e) => setMovementReason(e.target.value)} />
              </div>
              <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: 'auto' }}>
                Registrar
              </button>
            </form>
          )}

          {showClose && (
            <form onSubmit={handleClose} style={{ marginBottom: 8 }}>
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>FORMA</th>
                      <th>ESPERADO</th>
                      <th>CONTADO</th>
                    </tr>
                  </thead>
                  <tbody>
                    {METHODS.map((method) => (
                      <tr key={method}>
                        <td>{METHOD_LABELS[method]}</td>
                        <td>{currency(expected[method] ?? 0)}</td>
                        <td style={{ maxWidth: 140 }}>
                          <input
                            className="input"
                            type="number"
                            step="0.01"
                            value={counted[method] ?? ''}
                            onChange={(e) => setCounted((prev) => ({ ...prev, [method]: e.target.value }))}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '12px 0' }}>
                <span>
                  Divergência: <b>{currency(divergenceTotal)}</b>
                </span>
              </div>
              <div className="field" style={{ marginBottom: 12 }}>
                <label>Justificativa (obrigatória se houver divergência)</label>
                <textarea value={closeNotes} onChange={(e) => setCloseNotes(e.target.value)} />
              </div>
              <button className="btn btn-primary" type="submit" disabled={loading}>
                Confirmar fechamento
              </button>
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
            {sessions.map((s) => (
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
                <td>{s.divergenceTotal !== null && s.divergenceTotal !== undefined ? currency(Number(s.divergenceTotal)) : '—'}</td>
              </tr>
            ))}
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
