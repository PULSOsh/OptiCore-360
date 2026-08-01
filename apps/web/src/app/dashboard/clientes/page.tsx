'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, type Customer } from '@/lib/api';

export default function ClientesPage() {
  const router = useRouter();
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listCustomers()
      .then((r) => setCustomers(r.customers))
      .catch(() => setError('Não foi possível carregar os clientes.'));
  }, []);

  async function handleSearch(event: React.FormEvent) {
    event.preventDefault();
    try {
      const r = await api.listCustomers(search);
      setCustomers(r.customers);
    } catch {
      setError('Não foi possível buscar clientes.');
    }
  }

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <h1>Clientes</h1>
        </div>
        <button className="btn-primary" style={{ width: 'auto' }} onClick={() => router.push('/dashboard/clientes/novo')}>
          Novo cliente
        </button>
      </div>

      <form onSubmit={handleSearch} style={{ marginBottom: 16, display: 'flex', gap: 8 }}>
        <input
          type="search"
          placeholder="Buscar por nome"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            flex: 1,
            border: '1px solid var(--cinza-nebuloso)',
            borderRadius: 'var(--radius-sm)',
            padding: '10px 14px',
            fontSize: 14,
          }}
        />
        <button className="btn-secondary" type="submit">
          Buscar
        </button>
      </form>

      {error && <div className="auth-error">{error}</div>}

      {customers === null ? null : customers.length === 0 ? (
        <div className="empty-state">Nenhum cliente cadastrado ainda.</div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Nome</th>
              <th>Telefone</th>
              <th>E-mail</th>
              <th>Cadastrado em</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id} onClick={() => router.push(`/dashboard/clientes/${c.id}`)}>
                <td>{c.name}</td>
                <td>{c.phone ?? '—'}</td>
                <td>{c.email ?? '—'}</td>
                <td>{new Date(c.createdAt).toLocaleDateString('pt-BR')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
