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

  async function handleSearch(value: string) {
    setSearch(value);
    try {
      const r = await api.listCustomers(value);
      setCustomers(r.customers);
    } catch {
      setError('Não foi possível buscar clientes.');
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Clientes</h1>
          <p>Lista, segmentos, score e duplicidades</p>
        </div>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => router.push('/dashboard/clientes/novo')}>
            ＋ Novo cliente
          </button>
        </div>
      </div>

      {error && <div className="auth-error">{error}</div>}

      <div className="card table-card">
        <div className="table-toolbar">
          <input
            className="input"
            style={{ flex: 1 }}
            placeholder="Buscar em clientes..."
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
          />
          <span className="chip active">Todos</span>
          <span className="chip">Recorrentes</span>
          <span className="chip">Inativos</span>
        </div>

        {customers === null ? null : customers.length === 0 ? (
          <div className="empty-state">Nenhum cliente cadastrado ainda.</div>
        ) : (
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Telefone</th>
                  <th>E-mail</th>
                  <th>Cadastrado em</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id} onClick={() => router.push(`/dashboard/clientes/${c.id}`)}>
                    <td>
                      <b>{c.name}</b>
                      <br />
                      <small className="muted">{c.cpf ?? 'sem CPF cadastrado'}</small>
                    </td>
                    <td>{c.phone ?? '—'}</td>
                    <td>{c.email ?? '—'}</td>
                    <td>{new Date(c.createdAt).toLocaleDateString('pt-BR')}</td>
                    <td>›</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
