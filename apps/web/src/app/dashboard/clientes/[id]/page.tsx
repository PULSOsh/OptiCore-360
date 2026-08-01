'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api, ApiError, type CustomerDetail } from '@/lib/api';
import { NovaReceitaForm } from './nova-receita-form';

function formatEye(spherical: string | null, cylinder: string | null, axis: number | null) {
  if (!spherical && !cylinder && !axis) return '—';
  const parts = [];
  if (spherical) parts.push(`ESF ${spherical}`);
  if (cylinder) parts.push(`CIL ${cylinder}`);
  if (axis !== null) parts.push(`Eixo ${axis}°`);
  return parts.join(' · ');
}

export default function ClienteDetailPage() {
  const params = useParams<{ id: string }>();
  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showNewPrescription, setShowNewPrescription] = useState(false);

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

  if (error) {
    return (
      <div className="page-shell">
        <div className="auth-error">{error}</div>
      </div>
    );
  }

  if (!customer) {
    return <div className="page-shell" />;
  }

  const today = new Date();

  return (
    <div className="page-shell">
      <div className="breadcrumb">
        <Link href="/dashboard/clientes">Clientes</Link> / {customer.name}
      </div>
      <div className="page-header">
        <h1>{customer.name}</h1>
      </div>

      <section className="dashboard-content" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
        <div className="dashboard-card">
          <h3>Contato</h3>
          <p>{customer.phone ?? 'sem telefone'}</p>
          <p>{customer.email ?? 'sem e-mail'}</p>
        </div>
        <div className="dashboard-card">
          <h3>CPF</h3>
          <p>{customer.cpf ?? '—'}</p>
        </div>
        <div className="dashboard-card">
          <h3>Endereço</h3>
          <p>{customer.address ?? '—'}</p>
        </div>
        <div className="dashboard-card">
          <h3>Dependentes</h3>
          <p>{customer.dependents.length === 0 ? 'Nenhum' : customer.dependents.map((d) => d.name).join(', ')}</p>
        </div>
      </section>

      <div className="page-header" style={{ marginTop: 32 }}>
        <h1 style={{ fontSize: 16 }}>Receitas ópticas</h1>
        <button className="btn-secondary" onClick={() => setShowNewPrescription((v) => !v)}>
          {showNewPrescription ? 'Cancelar' : 'Nova receita'}
        </button>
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

      {customer.prescriptions.length === 0 ? (
        <div className="empty-state">Nenhuma receita cadastrada ainda.</div>
      ) : (
        <table className="data-table">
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
                    {expired && <span className="badge badge-warning">vencida</span>}
                  </td>
                  <td>{p.professionalName ?? '—'}</td>
                  <td>{formatEye(p.odSpherical, p.odCylinder, p.odAxis)}</td>
                  <td>{formatEye(p.oeSpherical, p.oeCylinder, p.oeAxis)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
