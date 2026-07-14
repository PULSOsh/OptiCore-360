import { Eye, EyeOff, KeyRound, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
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
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-gradient-to-b from-[#0a1a1a] via-[#003b3b] to-[#0a1a1a] p-4 sm:p-6" style={{ background: 'radial-gradient(circle at center, #004f4f 0%, #0a1a1a 100%)' }}>
      <style>{`
        @keyframes float-in { 
          from { opacity: 0; transform: translateY(24px) scale(0.97); } 
          to { opacity: 1; transform: translateY(0) scale(1); } 
        }
        .animate-float-in { animation: float-in 0.7s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      `}</style>
      
      <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjZmZmIiBmaWxsLW9wYWNpdHk9IjAuMDUiLz4KPC9zdmc+')] opacity-20" />

      <section className="animate-float-in relative z-10 w-full max-w-[420px] rounded-3xl border border-white/[0.12] bg-white/[0.07] p-8 shadow-2xl backdrop-blur-xl">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-400 mb-6 border border-emerald-500/30">
            <ShieldCheck size={14} /> Acesso Seguro
          </div>
          <h1 className="font-display text-4xl font-bold tracking-tight text-white mb-2" style={{ textShadow: '0 4px 24px rgba(0, 0, 0, 0.5)' }}>
            OptiCore <span className="text-emerald-400">360</span>
          </h1>
          <p className="text-sm text-white/50 tracking-widest uppercase">Gestão inteligente para ópticas</p>
        </div>

        {changeRequired ? (
          <div className="space-y-6">
            <div className="text-center">
              <p className="text-sm font-semibold text-emerald-400">{user === null ? 'Conta protegida' : `Olá, ${user.name}`}</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-white">Crie uma nova senha</h2>
              <p className="mt-2 text-sm text-white/60 leading-relaxed">Para continuar, substitua a senha temporária por uma senha exclusiva.</p>
              {user !== null ? <p className="mt-3 inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/70 border border-white/5">Perfil: {ROLE_LABEL[user.role]}</p> : null}
            </div>

            <form className="space-y-5" onSubmit={submitPasswordChange}>
              <PasswordField id="new-password" label="Nova senha" icon={<KeyRound size={18} />} value={newPassword} onChange={setNewPassword} visible={showPassword} onToggle={() => setShowPassword(!showPassword)} autoComplete="new-password" />
              <PasswordField id="confirmation" label="Confirme a nova senha" icon={<LockKeyhole size={18} />} value={confirmation} onChange={setConfirmation} visible={showPassword} onToggle={() => setShowPassword(!showPassword)} autoComplete="new-password" />
              <p className="text-[11px] text-white/40 leading-relaxed">{MINIMUM_PASSWORD_MESSAGE}</p>
              
              <Feedback error={error} notice={notice} />
              
              <button className="mt-2 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 font-semibold text-white shadow-lg transition-all hover:shadow-emerald-500/25 hover:brightness-110 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50" disabled={busy} type="submit">
                {busy ? 'Atualizando…' : 'Atualizar senha'}
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="font-display text-2xl font-semibold text-white">Entre na sua conta</h2>
              <p className="mt-2 text-sm text-white/60">Acesse os dados e a operação da sua loja.</p>
            </div>

            <form className="space-y-5" onSubmit={submitLogin}>
              <div>
                <label className="mb-2 block text-sm font-medium text-white/90" htmlFor="email">E-mail</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40"><Mail size={18} /></span>
                  <input className="min-h-[48px] w-full rounded-xl border border-white/[0.15] bg-white/[0.08] py-2 pl-11 pr-4 text-white placeholder:text-white/30 outline-none transition-all focus:border-emerald-400/50 focus:bg-white/[0.12] focus:ring-4 focus:ring-emerald-400/10" id="email" autoComplete="email" inputMode="email" placeholder="seu@email.com" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
                </div>
              </div>
              
              <PasswordField id="password" label="Senha" icon={<LockKeyhole size={18} />} placeholder="Sua senha" value={password} onChange={setPassword} visible={showPassword} onToggle={() => setShowPassword(!showPassword)} autoComplete="current-password" />
              
              <Feedback error={error} notice={null} />
              
              <button className="mt-4 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 font-semibold text-white shadow-lg transition-all hover:shadow-emerald-500/25 hover:brightness-110 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50" disabled={busy} type="submit">
                {busy ? 'Entrando…' : 'Entrar no sistema'}
              </button>
            </form>
          </div>
        )}
      </section>
    </main>
  );
}

interface PasswordFieldProps {
  autoComplete: string;
  id: string;
  label: string;
  icon: React.ReactNode;
  placeholder?: string;
  onChange: (value: string) => void;
  onToggle: () => void;
  value: string;
  visible: boolean;
}

function PasswordField({ autoComplete, id, label, icon, placeholder, onChange, onToggle, value, visible }: PasswordFieldProps) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-white/90" htmlFor={id}>{label}</label>
      <div className="relative">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40">{icon}</span>
        <input className="min-h-[48px] w-full rounded-xl border border-white/[0.15] bg-white/[0.08] py-2 pl-11 pr-12 text-white placeholder:text-white/30 outline-none transition-all focus:border-emerald-400/50 focus:bg-white/[0.12] focus:ring-4 focus:ring-emerald-400/10" id={id} autoComplete={autoComplete} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} required type={visible ? 'text' : 'password'} value={value} />
        <button aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'} className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-white/40 hover:bg-white/10 hover:text-white transition-colors" onClick={onToggle} type="button">
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}

interface FeedbackProps { error: string | null; notice: string | null; }

function Feedback({ error, notice }: FeedbackProps) {
  if (error !== null) return <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3.5 text-sm text-red-200" role="alert">{error}</div>;
  if (notice !== null) return <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3.5 text-sm text-emerald-200" role="status">{notice}</div>;
  return null;
}
