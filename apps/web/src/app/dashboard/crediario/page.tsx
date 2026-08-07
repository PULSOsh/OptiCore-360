'use client';

import { Fragment, useEffect, useState } from 'react';
import { api, ApiError, type CrediarioCustomer, type CrediarioDetail } from '@/lib/api';
import { EmptyState } from '@/lib/brand/EmptyState';
import { REAL_PAYMENT_METHODS } from '@/lib/payment-plan-fields';

const RISK_LABEL: Record<string, string> = {
  BLOQUEADO: 'Bloqueado',
  INADIMPLENTE: 'Inadimplente',
  LIMITE_ATINGIDO: 'Limite atingido',
  EM_USO: 'Em uso',
  SEM_USO: 'Sem uso',
};

const RISK_CLASS: Record<string, string> = {
  BLOQUEADO: 'critical',
  INADIMPLENTE: 'critical',
  LIMITE_ATINGIDO: 'attention',
  EM_USO: 'info',
  SEM_USO: 'ok',
};

function currency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function CrediarioPage() {
  const [customers, setCustomers] = useState<CrediarioCustomer[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [limitInput, setLimitInput] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CrediarioDetail | null>(null);
  const [saving, setSaving] = useState(false);
  const [payingInstallmentFor, setPayingInstallmentFor] = useState<string | null>(null);
  const [payingInstallmentMethod, setPayingInstallmentMethod] = useState('DINHEIRO');

  async function reload() {
    try {
      const { customers } = await api.listCrediarioCustomers();
      setCustomers(customers);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para consultar o crediário.');
      } else {
        setError('Não foi possível carregar o crediário.');
      }
    }
  }

  useEffect(() => {
    reload();
  }, []);

  async function handleSaveLimit(customerId: string) {
    setSaving(true);
    setError(null);
    try {
      await api.updateCustomerCredit(customerId, { creditLimit: limitInput ? Number(limitInput) : null });
      setEditingId(null);
      setLimitInput('');
      reload();
    } catch {
      setError('Não foi possível salvar o limite.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleBlock(customer: CrediarioCustomer) {
    setError(null);
    try {
      await api.updateCustomerCredit(customer.id, { creditBlocked: !customer.creditBlocked });
      reload();
    } catch {
      setError('Não foi possível atualizar o bloqueio.');
    }
  }

  async function handlePayInstallment(customerId: string, installmentId: string, method: string) {
    setError(null);
    try {
      await api.payInstallment(installmentId, { method });
      setPayingInstallmentFor(null);
      const data = await api.getCustomerCredit(customerId);
      setDetail(data);
      reload();
    } catch {
      setError('Não foi possível registrar o recebimento da parcela.');
    }
  }

  async function handleExpand(customerId: string) {
    if (expandedId === customerId) {
      setExpandedId(null);
      setDetail(null);
      return;
    }
    setExpandedId(customerId);
    try {
      const data = await api.getCustomerCredit(customerId);
      setDetail(data);
    } catch {
      setError('Não foi possível carregar o detalhe do cliente.');
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Crediário</h1>
          <p>Limite, risco, parcelas em aberto e bloqueio por inadimplência</p>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      {customers.length === 0 ? (
        <div className="card">
          <EmptyState
            illustration="empty-finance"
            title="Nenhum cliente com crediário ainda"
            description="Clientes com limite de crédito ou compras via crediário aparecerão aqui."
          />
        </div>
      ) : (
        <div className="card table-card">
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>CLIENTE</th>
                  <th>EM ABERTO</th>
                  <th>LIMITE</th>
                  <th>RISCO</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <Fragment key={c.id}>
                    <tr>
                      <td>{c.name}</td>
                      <td>{currency(c.exposure)}</td>
                      <td>
                        {editingId === c.id ? (
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                            <input
                              className="input"
                              type="number"
                              step="0.01"
                              style={{ width: 100, height: 32 }}
                              value={limitInput}
                              onChange={(e) => setLimitInput(e.target.value)}
                              placeholder="sem limite"
                            />
                            <button className="btn-link" disabled={saving} onClick={() => handleSaveLimit(c.id)}>
                              salvar
                            </button>
                          </div>
                        ) : (
                          <span>{c.creditLimit != null ? currency(c.creditLimit) : 'sem limite'}</span>
                        )}
                      </td>
                      <td>
                        <span className={`status ${RISK_CLASS[c.risk] ?? 'info'}`}>{RISK_LABEL[c.risk] ?? c.risk}</span>
                      </td>
                      <td>
                        <button
                          className="btn-link"
                          onClick={() => {
                            setEditingId(c.id);
                            setLimitInput(c.creditLimit != null ? String(c.creditLimit) : '');
                          }}
                        >
                          editar limite
                        </button>
                        <button className="btn-link" style={{ marginLeft: 8 }} onClick={() => handleToggleBlock(c)}>
                          {c.creditBlocked ? 'desbloquear' : 'bloquear'}
                        </button>
                        <button className="btn-link" style={{ marginLeft: 8 }} onClick={() => handleExpand(c.id)}>
                          {expandedId === c.id ? 'ocultar' : 'detalhes'}
                        </button>
                      </td>
                    </tr>
                    {expandedId === c.id && detail && (
                      <tr>
                        <td colSpan={5} style={{ background: 'rgba(47,143,130,0.04)' }}>
                          {detail.openSales.length === 0 ? (
                            <small className="muted">Nenhuma venda em aberto via crediário.</small>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '8px 0' }}>
                              {detail.openSales.map((s) => (
                                <div key={s.id}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                                    <span>
                                      Venda #{s.id.slice(0, 8)}
                                      {s.installments.length === 0 && s.dueDate
                                        ? ` · vencimento ${new Date(s.dueDate).toLocaleDateString('pt-BR')}`
                                        : ''}
                                      {s.overdue && (
                                        <span className="status critical" style={{ marginLeft: 6 }}>
                                          atrasada
                                        </span>
                                      )}
                                    </span>
                                    <b>{currency(s.balance)}</b>
                                  </div>
                                  {s.installments.length > 0 && (
                                    <div style={{ marginTop: 4, paddingLeft: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
                                      {s.installments.map((inst) => (
                                        <div key={inst.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
                                          <span>
                                            Parcela {inst.number}/{s.installments.length} — {currency(inst.amount)} — vence{' '}
                                            {new Date(inst.dueDate).toLocaleDateString('pt-BR')}{' '}
                                            {inst.status === 'PAGO' ? (
                                              <span className="status ok">paga</span>
                                            ) : inst.overdue ? (
                                              <span className="status critical">atrasada</span>
                                            ) : (
                                              <span className="status attention">pendente</span>
                                            )}
                                          </span>
                                          {inst.status !== 'PAGO' &&
                                            (payingInstallmentFor === inst.id ? (
                                              <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                                                <select
                                                  value={payingInstallmentMethod}
                                                  onChange={(e) => setPayingInstallmentMethod(e.target.value)}
                                                  style={{ height: 24, fontSize: 11 }}
                                                >
                                                  {REAL_PAYMENT_METHODS.map((m) => (
                                                    <option key={m.value} value={m.value}>
                                                      {m.label}
                                                    </option>
                                                  ))}
                                                </select>
                                                <button
                                                  className="btn-link"
                                                  onClick={() => handlePayInstallment(c.id, inst.id, payingInstallmentMethod)}
                                                >
                                                  ok
                                                </button>
                                                <button className="btn-link" onClick={() => setPayingInstallmentFor(null)}>
                                                  cancelar
                                                </button>
                                              </span>
                                            ) : (
                                              <button className="btn-link" onClick={() => setPayingInstallmentFor(inst.id)}>
                                                receber
                                              </button>
                                            ))}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
