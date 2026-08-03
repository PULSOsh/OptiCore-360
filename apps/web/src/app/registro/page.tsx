'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, ApiError } from '@/lib/api';
import { BrandLogo } from '@/lib/brand/BrandLogo';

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
      await api.register({ companyName: companyName.trim(), unitName: unitName.trim(), userName: userName.trim(), email: email.trim().toLowerCase(), password });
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
    <div className="login-page">
      <section className="login-art">
        <BrandLogo variant="negative" className="login-logo" />
        <h1>Comece grátis por 7 dias, sem compromisso.</h1>
        <p>Configure sua ótica, unidades e equipe em minutos e explore todos os módulos do OptiCore 360.</p>
        <div className="login-chips">
          <span className="chip">ERP óptico</span>
          <span className="chip">Multiunidade</span>
          <span className="chip">SaaS</span>
        </div>
      </section>

      <section className="login-form">
        <form className="login-box" onSubmit={handleSubmit}>
          <BrandLogo variant="horizontal" className="login-logo" />
          <h2>Criar sua conta</h2>
          <p className="muted">Configure sua ótica no OptiCore 360.</p>

          {error && <div className="auth-error" id="register-error" role="alert" aria-live="polite">{error}</div>}

          <div className="login-field">
            <label htmlFor="companyName">Nome da empresa</label>
            <input id="companyName" name="companyName" autoComplete="organization" minLength={2} maxLength={120} required value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          </div>

          <div className="login-field">
            <label htmlFor="unitName">Nome da unidade (matriz)</label>
            <input id="unitName" name="unitName" autoComplete="organization" minLength={2} maxLength={120} required value={unitName} onChange={(e) => setUnitName(e.target.value)} />
          </div>

          <div className="login-field">
            <label htmlFor="userName">Seu nome</label>
            <input id="userName" name="userName" autoComplete="name" minLength={2} maxLength={120} required value={userName} onChange={(e) => setUserName(e.target.value)} />
          </div>

          <div className="login-field">
            <label htmlFor="email">E-mail</label>
            <input id="email" name="email" type="email" inputMode="email" autoComplete="email" maxLength={254} spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>

          <div className="login-field">
            <label htmlFor="password">Senha</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              maxLength={128}
              aria-describedby={error ? 'register-error' : undefined}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button className="btn btn-primary login-submit" type="submit" disabled={loading}>
            {loading ? 'Criando...' : 'Criar minha conta'}
          </button>

          <p className="muted" style={{ textAlign: 'center', marginTop: 20 }}>
            Já tem conta? <Link href="/login">Entrar</Link>
          </p>
        </form>
      </section>
    </div>
  );
}
