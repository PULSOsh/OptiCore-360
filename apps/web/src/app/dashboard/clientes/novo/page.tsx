'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, ApiError } from '@/lib/api';
import { useMe } from '@/lib/me-context';

export default function NovoClientePage() {
  const router = useRouter();
  const me = useMe();
  const units = me.memberships.map((m) => m.unit);

  const [unitId, setUnitId] = useState(units[0]?.id ?? '');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [cpf, setCpf] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { customer } = await api.createCustomer({
        unitId,
        name,
        phone: phone || undefined,
        email: email || undefined,
        cpf: cpf || undefined,
        address: address || undefined,
      });
      router.push(`/dashboard/clientes/${customer.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para cadastrar clientes nesta unidade.');
      } else {
        setError('Não foi possível cadastrar o cliente.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-shell">
      <div className="breadcrumb">
        <Link href="/dashboard/clientes">Clientes</Link> / Novo cliente
      </div>
      <div className="page-header">
        <h1>Novo cliente</h1>
      </div>

      <form className="form-card" onSubmit={handleSubmit}>
        {error && <div className="auth-error">{error}</div>}

        {units.length > 1 && (
          <div className="form-field">
            <label htmlFor="unit">Unidade</label>
            <select
              id="unit"
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
              style={{
                border: '1px solid var(--cinza-nebuloso)',
                borderRadius: 'var(--radius-sm)',
                padding: '11px 14px',
                fontSize: 14,
              }}
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="form-field">
          <label htmlFor="name">Nome completo</label>
          <input id="name" required value={name} onChange={(e) => setName(e.target.value)} />
        </div>

        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="phone">Telefone</label>
            <input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="email">E-mail</label>
            <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        </div>

        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="cpf">CPF</label>
            <input id="cpf" value={cpf} onChange={(e) => setCpf(e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="address">Endereço</label>
            <input id="address" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
        </div>

        <div className="form-actions">
          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? 'Salvando...' : 'Salvar cliente'}
          </button>
          <button className="btn-secondary" type="button" onClick={() => router.back()}>
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
}
