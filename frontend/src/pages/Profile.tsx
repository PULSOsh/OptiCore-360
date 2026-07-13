import { KeyRound, Mail, Shield, UserRound } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { ROLE_LABEL } from '../auth/authApi';
import { PageHeader, SurfaceCard } from '../components/PageChrome';

export function Profile() {
  const { user } = useAuth();

  if (!user) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Meu Perfil" title="Perfil não encontrado" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-24">
      <PageHeader
        eyebrow="Configurações de Conta"
        title="Meu Perfil"
        description="Visualize seus dados de acesso e gerencie sua segurança."
      />

      <div className="grid gap-6 md:grid-cols-[1.5fr_1fr]">
        <SurfaceCard className="p-5 md:p-7">
          <div className="flex items-center gap-4">
            <div className="grid h-20 w-20 place-items-center rounded-full bg-brandPrimary-soft text-3xl text-brandPrimary">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="font-display text-2xl font-semibold text-textPrimary">{user.name}</h2>
              <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-surface-alt px-3 py-1 text-xs font-semibold text-textSecondary">
                <Shield size={14} className="text-brandPrimary" />
                {ROLE_LABEL[user.role]}
              </span>
            </div>
          </div>

          <div className="mt-8 space-y-6">
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-textMuted">Informações Pessoais</h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-border bg-surface-alt/50 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-textSecondary">
                    <UserRound size={16} /> Nome Completo
                  </div>
                  <div className="mt-2 text-lg font-semibold text-textPrimary">{user.name}</div>
                </div>
                <div className="rounded-2xl border border-border bg-surface-alt/50 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-textSecondary">
                    <Mail size={16} /> E-mail
                  </div>
                  <div className="mt-2 text-lg font-semibold text-textPrimary">
                    E-mail não exposto nesta sessão
                  </div>
                </div>
              </div>
            </div>
          </div>
        </SurfaceCard>

        <div className="space-y-6">
          <SurfaceCard className="p-5 md:p-7">
            <h3 className="flex items-center gap-2 font-display text-xl font-semibold text-textPrimary">
              <KeyRound size={20} className="text-brandPrimary" /> Segurança
            </h3>
            <p className="mt-2 text-sm text-textSecondary">
              Mantenha sua conta segura alterando sua senha periodicamente.
            </p>
            <div className="mt-6 space-y-4">
              <button
                type="button"
                className="w-full rounded-xl bg-brandPrimary py-3 font-semibold text-white transition-opacity hover:opacity-90"
                onClick={() => alert('Funcionalidade em desenvolvimento.')}
              >
                Alterar senha
              </button>
            </div>
          </SurfaceCard>
        </div>
      </div>
    </div>
  );
}
