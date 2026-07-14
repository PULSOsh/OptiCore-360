import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, LoaderCircle, ShieldAlert, Eye, EyeOff, Copy } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { APPLICATION_ROLE, ROLE_LABEL, type ApplicationRole } from '../auth/authApi';
import { useAuth } from '../auth/AuthProvider';
import { PageHeader, SurfaceCard } from '../components/PageChrome';
import { createMember, getMember, listProfiles, updateMember, type AccessProfile, type TeamMemberInput } from '../services/teamApi';

const EMPTY_FORM: TeamMemberInput = {
  commissionRateBasisPoints: 0,
  discountLimitBasisPoints: null,
  email: '',
  name: '',
  profileId: null,
  role: APPLICATION_ROLE.CONSULTANT,
};

const FIELD = 'mt-2 min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-textPrimary outline-none focus:border-brandPrimary focus:ring-2 focus:ring-brandPrimary/20';

function percentage(value: number): string {
  return (value / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

function roleDiscountCeiling(role: ApplicationRole): number {
  return role === APPLICATION_ROLE.ADMIN ? 10_000 : role === APPLICATION_ROLE.CONSULTANT ? 1_000 : 0;
}

export function TeamMemberRegistrationPage() {
  const { memberId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === APPLICATION_ROLE.ADMIN;

  const isEditing = Boolean(memberId);

  const [form, setForm] = useState<TeamMemberInput>(EMPTY_FORM);
  const [profiles, setProfiles] = useState<AccessProfile[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [autoPassword, setAutoPassword] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [generatedPassword, setGeneratedPassword] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      if (!isAdmin) return;
      try {
        const nextProfiles = await listProfiles();
        setProfiles(nextProfiles);

        if (memberId) {
          const member = await getMember(memberId);
          setForm({
            commissionRateBasisPoints: member.commissionRateBasisPoints,
            discountLimitBasisPoints: member.discountLimitBasisPoints,
            email: member.emailNormalized ?? '',
            name: member.name,
            profileId: member.profileId,
            role: member.role,
          });
        }
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Falha ao carregar dados do membro.');
      } finally {
        setLoading(false);
      }
    }
    void loadData();
  }, [isAdmin, memberId]);

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Acesso restrito" title="Área Administrativa" />
        <div role="alert" className="rounded-2xl border border-warning/20 bg-warning/10 px-4 py-4 text-sm font-medium text-textSecondary">
          Você não tem permissão para acessar esta página.
        </div>
      </div>
    );
  }

  const change = <K extends keyof TeamMemberInput>(key: K, nextValue: TeamMemberInput[K]) => {
    setForm((current) => ({ ...current, [key]: nextValue }));
  };

  const selectedProfile = profiles.find((profile) => profile.id === form.profileId);
  const ceiling = Math.min(roleDiscountCeiling(form.role), selectedProfile?.discountLimitBasisPoints ?? 10_000);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (isEditing && memberId) {
        await updateMember(memberId, form);
        navigate('/team', { replace: true });
      } else {
        const payload = autoPassword ? form : { ...form, initialPassword: form.initialPassword };
        const result = await createMember(payload);
        if (result.generatedPassword) {
          setGeneratedPassword(result.generatedPassword);
        } else {
          navigate('/team', { replace: true });
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível salvar o membro.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <LoaderCircle className="animate-spin text-brandPrimary" size={32} />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-24">
      <div>
        <Link to="/team" className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-textSecondary hover:text-textPrimary">
          <ArrowLeft size={16} /> Voltar para a equipe
        </Link>
        <PageHeader
          eyebrow="Equipe e Acesso"
          title={isEditing ? 'Editar Membro' : 'Novo Membro da Equipe'}
          description={isEditing ? 'Atualize as informações, papéis e comissões deste usuário.' : 'Cadastre um novo membro e defina seus limites e acessos no sistema.'}
        />
      </div>

      <div className="mx-auto max-w-3xl">
        <SurfaceCard className="overflow-hidden">
          <form className="p-5 md:p-7" onSubmit={(event) => void submit(event)}>
            {error !== null && (
              <div className="mb-6 flex items-start gap-3 rounded-2xl bg-danger/10 p-4 text-sm text-danger">
                <ShieldAlert size={20} className="shrink-0" />
                <p>{error}</p>
              </div>
            )}

            <div className="grid gap-6">
              <div className="grid gap-6 sm:grid-cols-2">
                <label className="sm:col-span-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.18em] text-textMuted">Nome completo</span>
                  <input aria-label="Nome" className={FIELD} required value={form.name} onChange={(event) => change('name', event.target.value)} />
                </label>
                
                <label className="sm:col-span-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.18em] text-textMuted">E-mail de acesso</span>
                  <input aria-label="E-mail" className={FIELD} required type="email" value={form.email} onChange={(event) => change('email', event.target.value)} />
                </label>
              </div>

              {!isEditing && (
                <>
                  <div className="my-2 h-px bg-border/50" />
                  <div className="grid gap-6 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <span className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-textMuted">Credenciais de Acesso</span>
                      
                      <label className="mb-4 flex cursor-pointer items-center gap-3 text-sm font-semibold text-textPrimary">
                        <input aria-label="Gerar senha automática" checked={autoPassword} className="h-5 w-5 accent-brandPrimary" type="checkbox" onChange={(event) => setAutoPassword(event.target.checked)} />
                        Gerar senha automática
                      </label>
                      
                      {autoPassword ? (
                        <p className="text-sm text-textSecondary">Uma senha segura será gerada automaticamente e exibida na próxima tela.</p>
                      ) : (
                        <label className="block max-w-sm">
                          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-textMuted">Senha inicial</span>
                          <div className="relative">
                            <input aria-label="Senha inicial" className={`${FIELD} pr-10`} required minLength={8} type={showPassword ? "text" : "password"} value={form.initialPassword ?? ''} onChange={(event) => change('initialPassword', event.target.value)} />
                            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-textMuted hover:text-textPrimary" aria-label="Alternar visibilidade">
                              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                          </div>
                        </label>
                      )}
                    </div>
                  </div>
                </>
              )}

              <div className="my-2 h-px bg-border/50" />

              <div className="grid gap-6 sm:grid-cols-2">
                <label>
                  <span className="text-xs font-semibold uppercase tracking-[0.18em] text-textMuted">Perfil Operacional</span>
                  <select aria-label="Perfil" className={FIELD} value={form.profileId ?? ''} onChange={(event) => change('profileId', event.target.value || null)}>
                    <option value="">Sem perfil adicional</option>
                    {profiles.map((profile) => (
                      <option key={profile.id} value={profile.id}>{profile.name}</option>
                    ))}
                  </select>
                </label>
                
                <label>
                  <span className="text-xs font-semibold uppercase tracking-[0.18em] text-textMuted">Papel de Sistema</span>
                  <select aria-label="Função" className={FIELD} value={form.role} onChange={(event) => change('role', event.target.value as ApplicationRole)}>
                    {Object.values(APPLICATION_ROLE).map((role) => (
                      <option key={role} value={role}>{ROLE_LABEL[role]}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="my-2 h-px bg-border/50" />

              <div className="grid gap-6 sm:grid-cols-2">
                <label>
                  <span className="text-xs font-semibold uppercase tracking-[0.18em] text-textMuted">Taxa de Comissão (%)</span>
                  <input aria-label="Comissão (%)" className={FIELD} inputMode="decimal" min="0" step="0.01" type="number" value={percentage(form.commissionRateBasisPoints)} onChange={(event) => change('commissionRateBasisPoints', Math.max(0, Math.round(Number(event.target.value || 0) * 100)))} />
                </label>
              </div>

              <fieldset className="mt-2 rounded-2xl border border-border bg-surface-alt/50 p-5">
                <legend className="px-2 text-xs font-semibold uppercase tracking-[0.18em] text-textMuted">Limite Individual de Desconto</legend>
                
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-textPrimary">
                  <input aria-label="Definir limite individual de desconto" checked={form.discountLimitBasisPoints !== null} className="h-5 w-5 accent-brandPrimary" type="checkbox" onChange={(event) => change('discountLimitBasisPoints', event.target.checked ? 0 : null)} />
                  Ativar limite específico para este membro
                </label>

                {form.discountLimitBasisPoints !== null && (
                  <div className="mt-4 border-t border-border/50 pt-4">
                    <label className="block max-w-xs">
                      <span className="text-sm text-textSecondary">Percentual máximo</span>
                      <input aria-label="Limite individual de desconto (%)" className={FIELD} inputMode="decimal" max={percentage(ceiling)} min="0" step="0.01" type="number" value={percentage(form.discountLimitBasisPoints)} onChange={(event) => change('discountLimitBasisPoints', Math.max(0, Math.min(ceiling, Math.round(Number(event.target.value || 0) * 100))))} />
                    </label>
                  </div>
                )}
                
                <p className="mt-4 text-xs leading-5 text-textSecondary">
                  Sem limite definido, aplica-se o teto do papel e do perfil. Com 0%, o membro não poderá conceder desconto.<br/>
                  <strong className="text-textPrimary">Teto atual calculado: {percentage(ceiling)}%</strong>
                </p>
              </fieldset>
            </div>

            <div className="mt-8 flex flex-col-reverse justify-end gap-3 border-t border-border/70 pt-6 sm:flex-row sm:items-center">
              <Link to="/team" className="flex min-h-12 items-center justify-center w-full sm:w-auto rounded-xl border border-border px-6 text-sm font-semibold text-textSecondary hover:bg-surface-alt">
                Cancelar
              </Link>
              <button className="flex min-h-12 w-full sm:w-auto items-center justify-center rounded-xl bg-brandPrimary px-8 text-sm font-semibold text-white disabled:opacity-60" disabled={saving} type="submit">
                {saving ? (
                  <span className="flex items-center gap-2"><LoaderCircle size={16} className="animate-spin" /> Salvando...</span>
                ) : (
                  isEditing ? 'Salvar Alterações' : 'Cadastrar Membro'
                )}
              </button>
            </div>
          </form>
        </SurfaceCard>
      </div>
      
      {generatedPassword !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-2xl">
            <h3 className="mb-2 text-xl font-bold text-textPrimary">Senha Gerada</h3>
            <p className="mb-6 text-sm text-textSecondary">O membro foi criado com sucesso. Copie a senha gerada abaixo. <strong className="text-warning">Ela não será exibida novamente.</strong></p>
            
            <div className="mb-6 flex items-center justify-between rounded-xl border border-border bg-surface-alt p-4">
              <code className="text-lg font-mono font-medium text-textPrimary">{generatedPassword}</code>
              <button onClick={() => void navigator.clipboard.writeText(generatedPassword)} className="flex items-center gap-2 rounded-lg bg-white p-2 text-sm font-medium text-textPrimary shadow-sm hover:bg-brandPrimary-soft" type="button">
                <Copy size={16} /> Copiar
              </button>
            </div>
            
            <button onClick={() => navigate('/team', { replace: true })} className="w-full rounded-xl bg-brandPrimary py-3 text-center text-sm font-semibold text-white hover:bg-brandPrimary-hover" type="button">
              Entendi, voltar para a equipe
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
