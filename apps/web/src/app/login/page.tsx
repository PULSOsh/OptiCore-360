'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, ApiError } from '@/lib/api';

const ERROR_MESSAGES: Record<string, string> = {
  credenciais_invalidas: 'E-mail ou senha incorretos.',
  conta_bloqueada: 'Conta temporariamente bloqueada por excesso de tentativas. Tente novamente mais tarde.',
  usuario_inativo: 'Usuário inativo. Fale com o administrador da sua empresa.',
  dados_invalidos: 'Preencha e-mail e senha corretamente.',
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.login({ email, password });
      router.push('/dashboard');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(ERROR_MESSAGES[err.code] ?? 'Não foi possível entrar. Tente novamente.');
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
        <h1 className="auth-title">OptiCore 360</h1>
        <p className="auth-subtitle">Entre para gerenciar sua ótica.</p>

        {error && <div className="auth-error">{error}</div>}

        <div className="form-field">
          <label htmlFor="email">E-mail</label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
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
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <button className="btn-primary" type="submit" disabled={loading}>
          {loading ? 'Entrando...' : 'Entrar'}
        </button>

        <p className="auth-footer">
          Ainda não tem conta? <Link href="/registro">Comece o teste grátis de 7 dias</Link>
        </p>
      </form>
    </div>
  );
}
