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
    <div className="login-page">
      <section className="login-art">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="brand-mark" style={{ width: 34, height: 34 }} />
          <strong style={{ fontSize: 17 }}>OptiCore 360</strong>
        </div>
        <h1>Gestão óptica completa, com clareza em cada decisão.</h1>
        <p>
          Vendas, receitas, medidas, lentes, ordens de serviço, estoque e resultados conectados em uma experiência
          premium.
        </p>
        <div className="login-chips">
          <span className="chip">ERP óptico</span>
          <span className="chip">Multiunidade</span>
          <span className="chip">SaaS</span>
        </div>
      </section>

      <section className="login-form">
        <form className="login-box" onSubmit={handleSubmit}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="brand-mark" style={{ width: 30, height: 30 }} />
            <strong style={{ color: 'var(--green-900)', fontSize: 15 }}>OptiCore 360</strong>
          </div>
          <h2>Bem-vindo de volta</h2>
          <p className="muted">Acesse a operação da sua ótica.</p>

          {error && <div className="auth-error">{error}</div>}

          <div className="login-field">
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

          <div className="login-field">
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

          <button className="btn btn-primary login-submit" type="submit" disabled={loading}>
            {loading ? 'Entrando...' : 'Entrar no sistema'}
          </button>

          <p className="muted" style={{ textAlign: 'center', marginTop: 20 }}>
            Ainda não tem conta? <Link href="/registro">Comece o teste grátis de 7 dias</Link>
          </p>
        </form>
      </section>
    </div>
  );
}
