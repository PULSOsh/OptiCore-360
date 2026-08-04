'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiError, type Lead, type Customer } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { useSetCrumb } from '@/lib/crumb-context';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

const STAGES: { value: string; label: string }[] = [
  { value: 'NOVO_CONTATO', label: 'Novo contato' },
  { value: 'QUALIFICADO', label: 'Qualificado' },
  { value: 'ORCAMENTO_ENVIADO', label: 'Orçamento enviado' },
  { value: 'NEGOCIACAO', label: 'Negociação' },
  { value: 'GANHO', label: 'Ganho' },
  { value: 'PERDIDO', label: 'Perdido' },
];

const SOURCES: { value: string; label: string }[] = [
  { value: 'INDICACAO', label: 'Indicação' },
  { value: 'REDES_SOCIAIS', label: 'Redes sociais' },
  { value: 'SITE', label: 'Site' },
  { value: 'PASSANTE', label: 'Passante' },
  { value: 'OUTRO', label: 'Outro' },
];

function nextStage(stage: string): string | null {
  const order = ['NOVO_CONTATO', 'QUALIFICADO', 'ORCAMENTO_ENVIADO', 'NEGOCIACAO', 'GANHO'];
  const index = order.indexOf(stage);
  if (index === -1 || index === order.length - 1) return null;
  return order[index + 1];
}

export default function CrmPage() {
  useSetCrumb('Funil');
  const me = useMe();
  const units = me.memberships.map((m) => m.unit);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showNewLead, setShowNewLead] = useState(false);
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerResults, setCustomerResults] = useState<Customer[]>([]);
  const [addingCustomer, setAddingCustomer] = useState(false);

  const [unitId, setUnitId] = useState(units[0]?.id ?? '');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [source, setSource] = useState('OUTRO');
  const [estimatedValue, setEstimatedValue] = useState('');
  const [saving, setSaving] = useState(false);

  async function reload() {
    try {
      const { leads } = await api.listLeads();
      setLeads(leads);
    } catch {
      setError('Não foi possível carregar o funil comercial.');
    }
  }

  useEffect(() => {
    reload();
  }, []);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await api.createLead({
        unitId,
        name,
        phone: phone || undefined,
        email: email || undefined,
        source,
        estimatedValue: estimatedValue ? Number(estimatedValue) : undefined,
      });
      setShowNewLead(false);
      setName('');
      setPhone('');
      setEmail('');
      setEstimatedValue('');
      reload();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para cadastrar leads nesta unidade.');
      } else {
        setError('Não foi possível cadastrar o lead.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleAdvance(lead: Lead) {
    const next = nextStage(lead.stage);
    if (!next) return;
    try {
      await api.updateLead(lead.id, { stage: next });
      reload();
    } catch {
      setError('Não foi possível mover o lead.');
    }
  }

  async function handleLose(lead: Lead) {
    try {
      await api.updateLead(lead.id, { stage: 'PERDIDO' });
      reload();
    } catch {
      setError('Não foi possível atualizar o lead.');
    }
  }

  async function handleConvert(lead: Lead) {
    setError(null);
    try {
      await api.convertLead(lead.id);
      reload();
    } catch {
      setError('Não foi possível converter o lead em cliente.');
    }
  }

  async function handleSearchCustomer(value: string) {
    setCustomerSearch(value);
    if (!value.trim()) {
      setCustomerResults([]);
      return;
    }
    try {
      const { customers } = await api.listCustomers(value);
      setCustomerResults(customers);
    } catch {
      setCustomerResults([]);
    }
  }

  async function handleAddCustomerToFunnel(customer: Customer) {
    setError(null);
    setAddingCustomer(true);
    try {
      await api.createLeadFromCustomer({ customerId: customer.id });
      setShowAddCustomer(false);
      setCustomerSearch('');
      setCustomerResults([]);
      reload();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'lead_ja_existe') {
        setError(`${customer.name} já está no funil comercial.`);
      } else {
        setError('Não foi possível adicionar este cliente ao funil.');
      }
    } finally {
      setAddingCustomer(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Funil comercial</h1>
          <p>Leads e oportunidades por estágio</p>
        </div>
        <div className="actions">
          <button
            className="btn btn-secondary"
            onClick={() => {
              setShowAddCustomer((v) => !v);
              setShowNewLead(false);
            }}
          >
            {showAddCustomer ? 'Cancelar' : '+ Adicionar cliente ao funil'}
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              setShowNewLead((v) => !v);
              setShowAddCustomer(false);
            }}
          >
            {showNewLead ? (
              'Cancelar'
            ) : (
              <>
                <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Novo lead
              </>
            )}
          </button>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      {showAddCustomer && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-title">
            <h3>Trazer cliente já cadastrado para o funil</h3>
          </div>
          <div className="field">
            <label htmlFor="funnel-customer-search">Buscar cliente pelo nome</label>
            <input
              id="funnel-customer-search"
              value={customerSearch}
              onChange={(e) => handleSearchCustomer(e.target.value)}
              placeholder="Digite o nome do cliente..."
            />
          </div>
          {customerResults.length > 0 && (
            <div style={{ marginTop: 8 }}>
              {customerResults.map((c) => (
                <div key={c.id} className="list-row">
                  <span style={{ fontSize: 13 }}>{c.name}</span>
                  <span />
                  <button
                    type="button"
                    className="btn-link"
                    disabled={addingCustomer}
                    onClick={() => handleAddCustomerToFunnel(c)}
                  >
                    adicionar ao funil
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showNewLead && (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={handleCreate}>
          <div className="form-grid">
            {units.length > 1 && (
              <div className="field">
                <label htmlFor="unit">Unidade</label>
                <select id="unit" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="field">
              <label htmlFor="name">Nome</label>
              <input id="name" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="phone">Telefone</label>
              <input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="email">E-mail</label>
              <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="source">Origem</label>
              <select id="source" value={source} onChange={(e) => setSource(e.target.value)}>
                {SOURCES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="value">Valor estimado</label>
              <input
                id="value"
                type="number"
                step="0.01"
                value={estimatedValue}
                onChange={(e) => setEstimatedValue(e.target.value)}
              />
            </div>
          </div>
          <div className="actions" style={{ marginLeft: 0, marginTop: 16 }}>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar lead'}
            </button>
          </div>
        </form>
      )}

      <div
        className="kanban-grid"
        style={{ '--kanban-cols': 'repeat(6, minmax(220px, 1fr))' } as React.CSSProperties}
      >
        {STAGES.map((stage) => {
          const stageLeads = leads.filter((l) => l.stage === stage.value);
          return (
            <div key={stage.value} className="card" style={{ minWidth: 220 }}>
              <div className="card-title">
                <h3 style={{ fontSize: 13 }}>
                  {stage.label} <span className="muted">({stageLeads.length})</span>
                </h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {stageLeads.length === 0 && (
                  <small className="muted">Nenhum lead neste estágio.</small>
                )}
                {stageLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="card"
                    style={{ padding: 10, boxShadow: 'none', border: '1px solid var(--border, #e2e8e4)' }}
                  >
                    <b style={{ fontSize: 13 }}>{lead.name}</b>
                    {lead.estimatedValue && (
                      <div style={{ fontSize: 12 }} className="muted">
                        {Number(lead.estimatedValue).toLocaleString('pt-BR', {
                          style: 'currency',
                          currency: 'BRL',
                        })}
                      </div>
                    )}
                    <div style={{ fontSize: 11, marginTop: 4 }} className="muted">
                      {SOURCES.find((s) => s.value === lead.source)?.label ?? lead.source}
                    </div>
                    {lead.customer && (
                      <div style={{ fontSize: 11, marginTop: 4 }}>
                        <Link className="btn-link" href={`/dashboard/clientes/${lead.customer.id}`}>
                          cliente: {lead.customer.name}
                        </Link>
                      </div>
                    )}
                    {stage.value !== 'PERDIDO' && !(stage.value === 'GANHO' && lead.customer) && (
                      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <button
                          className="btn btn-primary"
                          style={{ width: '100%', padding: '7px 10px', fontSize: 11 }}
                          onClick={() => handleConvert(lead)}
                        >
                          Converter em cliente
                        </button>
                        {stage.value !== 'GANHO' && (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              className="btn btn-secondary"
                              style={{ flex: 1, padding: '7px 10px', fontSize: 11 }}
                              onClick={() => handleAdvance(lead)}
                            >
                              Avançar
                            </button>
                            <button
                              className="btn-link"
                              style={{ fontSize: 11 }}
                              onClick={() => handleLose(lead)}
                            >
                              perdido
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
