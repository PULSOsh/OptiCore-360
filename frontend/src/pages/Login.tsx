import { Eye, EyeOff, KeyRound, LockKeyhole, Mail, ShieldCheck, ArrowRight } from 'lucide-react';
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
    <main className="flex min-h-dvh w-full overflow-hidden bg-background">
      <style>{`
        @keyframes float-in { 
          from { opacity: 0; transform: translateY(16px); } 
          to { opacity: 1; transform: translateY(0); } 
        }
        .animate-float-in { animation: float-in 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        
        @keyframes pulse-slow {
          0%, 100% { transform: scale(1) translate(0, 0); opacity: 0.5; }
          50% { transform: scale(1.1) translate(20px, -20px); opacity: 0.8; }
        }
        .animate-pulse-slow { animation: pulse-slow 15s ease-in-out infinite; }
      `}</style>
      
      {/* Esquerda: Branding & Visuals (Apenas Desktop) */}
      <section className="relative hidden lg:flex w-[45%] flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#0a1a1a] via-[#003b3b] to-[#0a1a1a] p-12">
        {/* Background Patterns & Animations */}
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjZmZmIiBmaWxsLW9wYWNpdHk9IjAuMDUiLz4KPC9zdmc+')] opacity-20" />
        <div className="absolute -top-24 -left-24 h-96 w-96 rounded-full bg-emerald-500/20 blur-[100px] animate-pulse-slow" />
        <div className="absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-teal-600/20 blur-[100px] animate-pulse-slow" style={{ animationDelay: '2s' }} />

        {/* Content */}
        <div className="relative z-10 flex flex-col items-center text-center animate-float-in">
          <img src="/logo.svg" alt="OptiCore 360" className="mb-12 h-16 w-auto drop-shadow-2xl" style={{ filter: 'brightness(0) invert(1)' }} />
          
          <div className="max-w-md space-y-6 rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-md">
            <h1 className="font-display text-4xl font-bold tracking-tight text-white leading-tight">
              A revolução visual<br/>da sua ótica.
            </h1>
            <p className="text-lg text-emerald-100/70">
              Controle vendas, estoque, comissões e muito mais em uma plataforma única e poderosa.
            </p>
          </div>
          
          <div className="mt-16 flex items-center gap-4 text-sm font-medium text-emerald-500/60">
            <span className="h-px w-12 bg-emerald-500/30" />
            OptiCore 360 &copy; {new Date().getFullYear()}
            <span className="h-px w-12 bg-emerald-500/30" />
          </div>
        </div>
      </section>

      {/* Direita: Formulário de Login */}
      <section className="relative flex w-full lg:w-[55%] items-center justify-center overflow-hidden bg-gradient-to-br from-[#0a1a1a] via-[#003b3b] to-[#0a1a1a] lg:bg-none lg:bg-surface px-6 py-12 lg:px-16 shadow-[-20px_0_40px_-10px_rgba(0,0,0,0.05)] z-20">
        
        {/* Efeitos WOW para Mobile (Escondidos no Desktop) */}
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjZmZmIiBmaWxsLW9wYWNpdHk9IjAuMDUiLz4KPC9zdmc+')] opacity-20 lg:hidden" />
        <div className="absolute -top-32 -right-32 h-96 w-96 rounded-full bg-emerald-500/20 blur-[100px] animate-pulse-slow lg:hidden" />
        <div className="absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-teal-600/20 blur-[100px] animate-pulse-slow lg:hidden" style={{ animationDelay: '2s' }} />

        {/* Mobile Header com Logo Invertida no fundo escuro */}
        <div className="absolute left-0 right-0 top-12 flex justify-center lg:hidden">
          <img src="/logo.svg" alt="OptiCore 360" className="h-10 w-auto drop-shadow-xl" style={{ filter: 'brightness(0) invert(1)' }} />
        </div>

        <div className="w-full max-w-[420px] animate-float-in mt-16 lg:mt-0 relative z-10 rounded-3xl border border-white/10 lg:border-transparent bg-white/5 lg:bg-transparent p-6 sm:p-8 lg:p-0 backdrop-blur-xl lg:backdrop-blur-none shadow-2xl lg:shadow-none">
          
          {changeRequired ? (
            <div className="space-y-8">
              <div>
                <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-600 border border-amber-500/20">
                  <LockKeyhole size={14} /> Redefinição Necessária
                </div>
                <h2 className="font-display text-3xl font-bold text-textPrimary">Crie uma nova senha</h2>
                <p className="mt-2 text-textSecondary">
                  {user === null ? 'Sua conta exige uma atualização de segurança.' : `Olá, ${user.name}. Substitua sua senha temporária.`}
                </p>
                {user !== null ? <p className="mt-4 inline-block rounded-lg bg-surface-alt px-3 py-1 text-xs font-semibold text-textMuted border border-border">Perfil: {ROLE_LABEL[user.role]}</p> : null}
              </div>

              <form className="space-y-6" onSubmit={submitPasswordChange}>
                <div className="space-y-4">
                  <PasswordField id="new-password" label="Nova senha" icon={<KeyRound size={18} />} value={newPassword} onChange={setNewPassword} visible={showPassword} onToggle={() => setShowPassword(!showPassword)} autoComplete="new-password" />
                  <PasswordField id="confirmation" label="Confirme a nova senha" icon={<LockKeyhole size={18} />} value={confirmation} onChange={setConfirmation} visible={showPassword} onToggle={() => setShowPassword(!showPassword)} autoComplete="new-password" />
                </div>
                <p className="text-[11px] text-textMuted">{MINIMUM_PASSWORD_MESSAGE}</p>
                
                <Feedback error={error} notice={notice} />
                
                <button className="group mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-brandPrimary px-4 font-semibold text-white shadow-lg shadow-brandPrimary/25 transition-all hover:bg-brandPrimary-hover active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50" disabled={busy} type="submit">
                  {busy ? 'Atualizando…' : 'Confirmar Nova Senha'}
                  {!busy && <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-8">
              <div>
                <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/10 lg:bg-brandPrimary/10 px-3 py-1.5 text-xs font-semibold text-white lg:text-brandPrimary border border-white/20 lg:border-brandPrimary/20">
                  <ShieldCheck size={14} /> Acesso Seguro
                </div>
                <h2 className="font-display text-3xl font-bold text-white lg:text-textPrimary">Bem-vindo de volta</h2>
                <p className="mt-2 text-white/60 lg:text-textSecondary">Insira suas credenciais corporativas para acessar.</p>
              </div>

              <form className="space-y-5" onSubmit={submitLogin}>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-white/90 lg:text-textPrimary" htmlFor="email">E-mail corporativo</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 lg:text-textMuted"><Mail size={18} /></span>
                    <input className="min-h-[52px] w-full rounded-2xl border border-white/20 lg:border-border bg-white/5 lg:bg-surface-alt/50 py-2 pl-11 pr-4 text-white lg:text-textPrimary placeholder:text-white/30 lg:placeholder:text-textMuted outline-none transition-all focus:border-brandPrimary focus:bg-white/10 lg:focus:bg-surface focus:ring-4 focus:ring-brandPrimary/10 [&:-webkit-autofill]:[transition:background-color_9999s_ease-in-out_0s] [&:-webkit-autofill]:[-webkit-text-fill-color:white] lg:[&:-webkit-autofill]:[-webkit-text-fill-color:inherit]" id="email" autoComplete="email" inputMode="email" placeholder="seu.nome@otica.com" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
                  </div>
                </div>
                
                <PasswordField id="password" label="Senha" icon={<LockKeyhole size={18} />} placeholder="••••••••" value={password} onChange={setPassword} visible={showPassword} onToggle={() => setShowPassword(!showPassword)} autoComplete="current-password" />
                
                <Feedback error={error} notice={null} />
                
                <button className="group mt-8 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-brandPrimary px-4 font-semibold text-white shadow-lg shadow-brandPrimary/25 transition-all hover:bg-brandPrimary-hover active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50" disabled={busy} type="submit">
                  {busy ? 'Autenticando…' : 'Entrar no Sistema'}
                  {!busy && <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />}
                </button>
              </form>
            </div>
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
      <label className="mb-2 block text-sm font-semibold text-white/90 lg:text-textPrimary" htmlFor={id}>{label}</label>
      <div className="relative">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 lg:text-textMuted">{icon}</span>
        <input className="min-h-[52px] w-full rounded-2xl border border-white/20 lg:border-border bg-white/5 lg:bg-surface-alt/50 py-2 pl-11 pr-12 text-white lg:text-textPrimary placeholder:text-white/30 lg:placeholder:text-textMuted outline-none transition-all focus:border-brandPrimary focus:bg-white/10 lg:focus:bg-surface focus:ring-4 focus:ring-brandPrimary/10 [&:-webkit-autofill]:[transition:background-color_9999s_ease-in-out_0s] [&:-webkit-autofill]:[-webkit-text-fill-color:white] lg:[&:-webkit-autofill]:[-webkit-text-fill-color:inherit]" id={id} autoComplete={autoComplete} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} required type={visible ? 'text' : 'password'} value={value} />
        <button aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'} className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl text-white/40 lg:text-textMuted hover:bg-white/10 lg:hover:bg-surface hover:text-white lg:hover:text-textPrimary lg:hover:shadow-sm border border-transparent lg:hover:border-border transition-all" onClick={onToggle} type="button">
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}

interface FeedbackProps { error: string | null; notice: string | null; }

function Feedback({ error, notice }: FeedbackProps) {
  if (error !== null) return <div className="mt-4 rounded-xl border border-red-500/20 bg-red-50/50 dark:bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-400 font-medium" role="alert">{error}</div>;
  if (notice !== null) return <div className="mt-4 rounded-xl border border-emerald-500/20 bg-emerald-50/50 dark:bg-emerald-500/10 p-4 text-sm text-emerald-600 dark:text-emerald-400 font-medium" role="status">{notice}</div>;
  return null;
}
