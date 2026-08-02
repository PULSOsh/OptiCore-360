'use client';

import { useEffect, useState } from 'react';
import { api, ApiError, type Lead } from '@/lib/api';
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

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Funil comercial</h1>
          <p>Leads e oportunidades por estágio</p>
        </div>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => setShowNewLead((v) => !v)}>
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
                    {stage.value !== 'GANHO' && stage.value !== 'PERDIDO' && (
                      <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
                        <button className="btn-link" onClick={() => handleAdvance(lead)}>
                          avançar
                        </button>
                        <button className="btn-link" onClick={() => handleLose(lead)}>
                          perdido
                        </button>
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
