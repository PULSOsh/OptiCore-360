import { Eye, EyeOff, KeyRound, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';

import { AUTH_STATUS, useAuth } from '../auth/AuthProvider';
import { ROLE_LABEL } from '../auth/authApi';

const MINIMUM_PASSWORD_MESSAGE = 'Use ao menos 12 caracteres, incluindo maiúscula, minúscula, número e símbolo.';

function passwordMeetsPolicy(password: string): boolean {
  return password.length >= 12 && /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password) && /[^A-Za-z0-9]/.test(password);
}

function readRedirect(value: unknown): string {
  if (typeof value !== 'object' || value === null || !('from' in value) || typeof value.from !== 'string') return '/';
  return value.from.startsWith('/') && !value.from.startsWith('//') ? value.from : '/';
}

export function Login() {
  const { login, status, updatePassword, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const changeRequired = user?.mustChangePassword === true;

  if (status === AUTH_STATUS.AUTHENTICATED && user !== null && !user.mustChangePassword && !changeRequired) {
    return <Navigate to={readRedirect(location.state)} replace />;
  }

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const authenticatedUser = await login(email.trim(), password);
      if (authenticatedUser.mustChangePassword) {
        navigate('/login?alterar-senha=1', { replace: true });
      } else {
        navigate(readRedirect(location.state), { replace: true });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível entrar.');
    } finally {
      setBusy(false);
    }
  }

  async function submitPasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!passwordMeetsPolicy(newPassword)) {
      setError(MINIMUM_PASSWORD_MESSAGE);
      return;
    }
    if (newPassword !== confirmation) {
      setError('A confirmação de senha não confere.');
      return;
    }
    setBusy(true);
    try {
      await updatePassword(newPassword);
      setNotice('Senha atualizada. Você já pode acessar o sistema.');
      navigate(readRedirect(location.state), { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível atualizar sua senha.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative grid min-h-dvh overflow-hidden bg-page px-4 py-6 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:p-10">
      <div className="pointer-events-none absolute -left-24 top-[-4rem] h-72 w-72 rounded-full bg-brandPrimary/20 blur-3xl" />
      <section className="relative mx-auto flex w-full max-w-lg flex-col justify-between rounded-[2rem] border border-border/70 bg-surface/90 p-6 shadow-xl backdrop-blur sm:p-9 lg:mx-0 lg:max-w-none">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-brandPrimary-soft px-3 py-2 text-xs font-semibold text-brandPrimary"><ShieldCheck size={15} /> Acesso seguro</div>
          <h1 className="mt-7 font-display text-3xl font-semibold tracking-tight text-textPrimary sm:text-4xl">OptiCore <span className="text-brandPrimary">360</span></h1>
          <p className="mt-2 text-xs font-semibold uppercase tracking-[0.28em] text-textMuted">Gestão inteligente para ópticas</p>
          <div className="mt-10 space-y-4 text-sm text-textSecondary">
            <p className="flex gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-surface-alt text-brandPrimary"><KeyRound size={16} /></span> Seus acessos são definidos pelo perfil: Administrador, Vendedor ou Marketing.</p>
            <p className="flex gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-surface-alt text-brandPrimary"><LockKeyhole size={16} /></span> A sessão usa cookies seguros e proteção contra ações indevidas.</p>
          </div>
        </div>
        <p className="mt-12 text-xs text-textMuted">Use sua conta corporativa. Em caso de acesso bloqueado, fale com um administrador.</p>
      </section>

      <section className="relative mx-auto flex w-full max-w-lg items-center py-7 lg:py-0">
        <div className="w-full rounded-[2rem] border border-border/70 bg-surface p-6 shadow-lg sm:p-9">
          {changeRequired ? (
            <>
              <p className="text-sm font-semibold text-brandPrimary">{user === null ? 'Conta protegida' : `Olá, ${user.name}`}</p>
              <h2 className="mt-2 font-display text-2xl font-semibold text-textPrimary">Crie uma nova senha</h2>
              <p className="mt-2 text-sm text-textSecondary">Para continuar, substitua a senha temporária por uma senha exclusiva.</p>
              {user !== null ? <p className="mt-3 inline-flex rounded-full bg-surface-alt px-3 py-1 text-xs font-semibold text-textSecondary">Perfil: {ROLE_LABEL[user.role]}</p> : null}
              <form className="mt-7 space-y-5" onSubmit={submitPasswordChange}>
                <PasswordField id="new-password" label="Nova senha" value={newPassword} onChange={setNewPassword} visible={showPassword} onToggle={() => setShowPassword((visible) => !visible)} autoComplete="new-password" />
                <PasswordField id="confirmation" label="Confirme a nova senha" value={confirmation} onChange={setConfirmation} visible={showPassword} onToggle={() => setShowPassword((visible) => !visible)} autoComplete="new-password" />
                <p className="text-xs text-textMuted">{MINIMUM_PASSWORD_MESSAGE}</p>
                <Feedback error={error} notice={notice} />
                <button className="min-h-11 w-full rounded-2xl bg-brandPrimary px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brandPrimary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-brandPrimary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60" disabled={busy} type="submit">{busy ? 'Atualizando…' : 'Atualizar senha e continuar'}</button>
              </form>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-brandPrimary">Bem-vindo de volta</p>
              <h2 className="mt-2 font-display text-2xl font-semibold text-textPrimary">Entre na sua conta</h2>
              <p className="mt-2 text-sm text-textSecondary">Acesse os dados e a operação da sua loja.</p>
              <form className="mt-7 space-y-5" onSubmit={submitLogin}>
                <label className="block text-sm font-semibold text-textPrimary" htmlFor="email">E-mail<input className="mt-2 min-h-11 w-full rounded-2xl border border-border bg-surface-alt px-4 text-base font-normal outline-none transition focus:border-brandPrimary focus:ring-2 focus:ring-brandPrimary/20" id="email" autoComplete="email" inputMode="email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} /></label>
                <PasswordField id="password" label="Senha" value={password} onChange={setPassword} visible={showPassword} onToggle={() => setShowPassword((visible) => !visible)} autoComplete="current-password" />
                <Feedback error={error} notice={null} />
                <button className="min-h-11 w-full rounded-2xl bg-brandPrimary px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brandPrimary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-brandPrimary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60" disabled={busy} type="submit">{busy ? 'Entrando…' : 'Entrar no sistema'}</button>
              </form>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

interface PasswordFieldProps {
  autoComplete: string;
  id: string;
  label: string;
  onChange: (value: string) => void;
  onToggle: () => void;
  value: string;
  visible: boolean;
}

function PasswordField({ autoComplete, id, label, onChange, onToggle, value, visible }: PasswordFieldProps) {
  return <label className="block text-sm font-semibold text-textPrimary" htmlFor={id}>{label}<span className="relative mt-2 block"><input className="min-h-11 w-full rounded-2xl border border-border bg-surface-alt py-3 pl-4 pr-12 text-base font-normal outline-none transition focus:border-brandPrimary focus:ring-2 focus:ring-brandPrimary/20" id={id} autoComplete={autoComplete} onChange={(event) => onChange(event.target.value)} required type={visible ? 'text' : 'password'} value={value} /><button aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'} className="absolute inset-y-0 right-2 grid w-10 place-items-center rounded-xl text-textMuted focus:outline-none focus-visible:ring-2 focus-visible:ring-brandPrimary" onClick={onToggle} type="button">{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>;
}

interface FeedbackProps { error: string | null; notice: string | null; }

function Feedback({ error, notice }: FeedbackProps) {
  if (error !== null) return <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>;
  if (notice !== null) return <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700" role="status">{notice}</p>;
  return null;
}
