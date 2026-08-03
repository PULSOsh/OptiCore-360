'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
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
        name: name.trim(),
        phone: phone.trim() || undefined,
        email: email.trim().toLowerCase() || undefined,
        cpf: cpf.trim() || undefined,
        address: address.trim() || undefined,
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
    <>
      <div className="page-head">
        <div>
          <h1>Novo cliente</h1>
          <p>Cadastro, timeline, clínico, comercial e financeiro</p>
        </div>
      </div>

      <form className="card" style={{ maxWidth: 720 }} onSubmit={handleSubmit}>
        {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}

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

          <div className="field" style={{ gridColumn: 'span 2' }}>
            <label htmlFor="name">Nome completo</label>
            <input id="name" name="name" autoComplete="name" minLength={2} maxLength={120} required value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          <div className="field">
            <label htmlFor="cpf">CPF</label>
            <input id="cpf" name="cpf" inputMode="numeric" autoComplete="off" maxLength={14} placeholder="000.000.000-00" value={cpf} onChange={(e) => setCpf(e.target.value)} />
          </div>

          <div className="field">
            <label htmlFor="phone">Telefone</label>
            <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="(00) 00000-0000" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>

          <div className="field">
            <label htmlFor="email">E-mail</label>
            <input id="email" name="email" type="email" inputMode="email" autoComplete="email" maxLength={254} spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>

          <div className="field" style={{ gridColumn: 'span 2' }}>
            <label htmlFor="address">Endereço</label>
            <input id="address" name="address" autoComplete="street-address" maxLength={240} value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
        </div>

        <div className="actions" style={{ marginLeft: 0, marginTop: 20 }}>
          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? 'Salvando...' : 'Salvar cliente'}
          </button>
          <button className="btn btn-secondary" type="button" onClick={() => router.back()}>
            Cancelar
          </button>
        </div>
      </form>
    </>
  );
}
