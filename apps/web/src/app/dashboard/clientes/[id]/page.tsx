'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { api, ApiError, type CustomerDetail } from '@/lib/api';
import { useSetCrumb } from '@/lib/crumb-context';
import { NovaReceitaForm } from './nova-receita-form';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

function ageFromBirthDate(birthDate: string | null): number | null {
  if (!birthDate) return null;
  const diff = Date.now() - new Date(birthDate).getTime();
  return Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
}

function formatEyeFull(spherical: string | null, cylinder: string | null, axis: number | null) {
  if (!spherical && !cylinder) return 'Sem registro';
  const sph = spherical ? Number(spherical).toFixed(2).replace('.', ',') : '0,00';
  const cyl = cylinder ? Number(cylinder).toFixed(2).replace('.', ',') : '0,00';
  return `${sph} / ${cyl}${axis !== null ? ` × ${axis}` : ''}`;
}

const TABS = ['Visão geral', 'Receitas', 'Medidas', 'Compras', 'Atendimentos', 'Financeiro', 'Documentos'] as const;
type Tab = (typeof TABS)[number];

export default function ClienteDetailPage() {
  const params = useParams<{ id: string }>();
  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('Visão geral');
  const [showNewPrescription, setShowNewPrescription] = useState(false);

  useSetCrumb(customer?.name);

  async function reload() {
    try {
      const { customer } = await api.getCustomer(params.id);
      setCustomer(customer);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setError('Cliente não encontrado.');
      } else {
        setError('Não foi possível carregar o cliente.');
      }
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const timeline = useMemo(() => {
    if (!customer) return [];
    const events = [
      {
        date: customer.createdAt,
        title: 'Cliente cadastrado',
        description: `${customer.name} adicionado ao cadastro.`,
      },
      ...customer.prescriptions.map((p) => ({
        date: p.createdAt ?? p.issuedAt,
        title: 'Receita adicionada',
        description: `Receita ${p.professionalName ? `de ${p.professionalName} ` : ''}emitida em ${new Date(
          p.issuedAt,
        ).toLocaleDateString('pt-BR')}.`,
      })),
    ];
    return events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [customer]);

  if (error) {
    return <div className="auth-error">{error}</div>;
  }

  if (!customer) {
    return null;
  }

  const latestPrescription = customer.prescriptions[0];
  const today = new Date();
  const memberSince = new Date(customer.createdAt).getFullYear();
  const age = ageFromBirthDate(customer.birthDate);

  return (
    <>
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div className="avatar" style={{ width: 64, height: 64, fontSize: 18 }}>
            {initials(customer.name)}
          </div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <h2 style={{ margin: '0 0 5px' }}>{customer.name}</h2>
            <div className="muted">
              {customer.cpf ? `CPF ${customer.cpf} • ` : ''}
              {age !== null ? `${age} anos • ` : ''}
              Cliente desde {memberSince}
            </div>
            <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <span className="status ok">Ativo</span>
              {latestPrescription && (
                <span className="status info">{customer.prescriptions.length} receita(s)</span>
              )}
              {customer.dependents.length > 0 && (
                <span className="status info">{customer.dependents.length} dependente(s)</span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t} className={`tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'Visão geral' && (
        <div className="split">
          <div>
            <div className="grid grid-3">
              <div className="card">
                <small className="muted">Receita atual</small>
                {latestPrescription ? (
                  <>
                    <h3 style={{ fontSize: 13 }}>
                      Emitida em {new Date(latestPrescription.issuedAt).toLocaleDateString('pt-BR')}
                    </h3>
                    <div className="prescription-visual">
                      <div className="eye-panel">
                        <b>OD</b>
                        <div>
                          {formatEyeFull(latestPrescription.odSpherical, latestPrescription.odCylinder, latestPrescription.odAxis)}
                        </div>
                      </div>
                      <div className="eye-panel oe">
                        <b>OE</b>
                        <div>
                          {formatEyeFull(latestPrescription.oeSpherical, latestPrescription.oeCylinder, latestPrescription.oeAxis)}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="muted" style={{ fontSize: 12 }}>
                    Nenhuma receita cadastrada.
                  </p>
                )}
              </div>
              <div className="card">
                <small className="muted">Contato</small>
                <p style={{ fontSize: 13, margin: '8px 0 0' }}>{customer.phone ?? 'sem telefone'}</p>
                <p style={{ fontSize: 13, margin: '4px 0 0' }}>{customer.email ?? 'sem e-mail'}</p>
              </div>
              <div className="card">
                <small className="muted">Dependentes</small>
                <p style={{ fontSize: 13, margin: '8px 0 0' }}>
                  {customer.dependents.length === 0
                    ? 'Nenhum cadastrado'
                    : customer.dependents.map((d) => d.name).join(', ')}
                </p>
              </div>
            </div>

            <div className="card" style={{ marginTop: 16 }}>
              <div className="card-title">
                <h3>Linha do tempo</h3>
              </div>
              <div className="timeline">
                {timeline.map((event, i) => (
                  <div className="timeline-item" key={i}>
                    <strong>{event.title}</strong>
                    <p>{event.description}</p>
                    <small className="muted">{new Date(event.date).toLocaleString('pt-BR')}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <aside className="side-panel">
            <div className="card">
              <div className="card-title">
                <h3>Endereço</h3>
              </div>
              <p style={{ fontSize: 12 }}>{customer.address ?? 'Não informado'}</p>
            </div>
            <div className="card" style={{ marginTop: 16 }}>
              <div className="card-title">
                <h3>Consentimentos</h3>
              </div>
              <div className="list-row">
                <span style={{ fontSize: 11 }}>Dados pessoais</span>
                <span />
                <span className="badge">{customer.personalDataConsent}</span>
              </div>
              <div className="list-row">
                <span style={{ fontSize: 11 }}>Dados clínicos</span>
                <span />
                <span className="badge">{customer.clinicalDataConsent}</span>
              </div>
              <div className="list-row">
                <span style={{ fontSize: 11 }}>Marketing</span>
                <span />
                <span className="badge">{customer.marketingConsent}</span>
              </div>
            </div>
          </aside>
        </div>
      )}

      {tab === 'Receitas' && (
        <>
          <div className="page-head" style={{ margin: '0 0 16px' }}>
            <div />
            <div className="actions">
              <button className="btn btn-secondary" onClick={() => setShowNewPrescription((v) => !v)}>
                {showNewPrescription ? 'Cancelar' : '＋ Nova receita'}
              </button>
            </div>
          </div>

          {showNewPrescription && (
            <NovaReceitaForm
              customerId={customer.id}
              onCreated={() => {
                setShowNewPrescription(false);
                reload();
              }}
            />
          )}

          <div className="card table-card">
            {customer.prescriptions.length === 0 ? (
              <div className="empty-state">Nenhuma receita cadastrada ainda.</div>
            ) : (
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Emitida em</th>
                      <th>Validade</th>
                      <th>Profissional</th>
                      <th>OD</th>
                      <th>OE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customer.prescriptions.map((p) => {
                      const expired = p.expiresAt ? new Date(p.expiresAt) < today : false;
                      return (
                        <tr key={p.id}>
                          <td>{new Date(p.issuedAt).toLocaleDateString('pt-BR')}</td>
                          <td>
                            {p.expiresAt ? new Date(p.expiresAt).toLocaleDateString('pt-BR') : '—'}{' '}
                            {expired && <span className="status attention">vencida</span>}
                          </td>
                          <td>{p.professionalName ?? '—'}</td>
                          <td>{formatEyeFull(p.odSpherical, p.odCylinder, p.odAxis)}</td>
                          <td>{formatEyeFull(p.oeSpherical, p.oeCylinder, p.oeAxis)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {tab !== 'Visão geral' && tab !== 'Receitas' && (
        <div className="card">
          <div className="empty-state">Este módulo ainda está em construção e chega em uma próxima fase.</div>
        </div>
      )}
    </>
  );
}
