'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, ApiError } from '@/lib/api';

const ERROR_MESSAGES: Record<string, string> = {
  email_ja_cadastrado: 'Este e-mail já está cadastrado.',
  dados_invalidos: 'Verifique os dados informados.',
};

export default function RegistroPage() {
  const router = useRouter();
  const [companyName, setCompanyName] = useState('');
  const [unitName, setUnitName] = useState('Matriz');
  const [userName, setUserName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.register({ companyName, unitName, userName, email, password });
      router.push('/dashboard');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(ERROR_MESSAGES[err.code] ?? 'Não foi possível concluir o cadastro.');
      } else {
        setError('Não foi possível conectar ao servidor.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-shell">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1 className="auth-title">Comece grátis por 7 dias</h1>
        <p className="auth-subtitle">Configure sua ótica no OptiCore 360.</p>

        {error && <div className="auth-error">{error}</div>}

        <div className="form-field">
          <label htmlFor="companyName">Nome da empresa</label>
          <input id="companyName" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
        </div>

        <div className="form-field">
          <label htmlFor="unitName">Nome da unidade (matriz)</label>
          <input id="unitName" required value={unitName} onChange={(e) => setUnitName(e.target.value)} />
        </div>

        <div className="form-field">
          <label htmlFor="userName">Seu nome</label>
          <input id="userName" required value={userName} onChange={(e) => setUserName(e.target.value)} />
        </div>

        <div className="form-field">
          <label htmlFor="email">E-mail</label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="form-field">
          <label htmlFor="password">Senha</label>
          <input
            id="password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <button className="btn-primary" type="submit" disabled={loading}>
          {loading ? 'Criando...' : 'Criar minha conta'}
        </button>

        <p className="auth-footer">
          Já tem conta? <Link href="/login">Entrar</Link>
        </p>
      </form>
    </div>
  );
}
