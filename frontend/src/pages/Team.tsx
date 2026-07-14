import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, Plus, X, Loader2 } from 'lucide-react';

import { useAuth } from '../auth/AuthProvider';
import { PageHeader, SurfaceCard } from '../components/PageChrome';
import { deactivateMember, deleteMember, listGoals, listMembers, listProfiles, requestMemberPasswordReset, createGoal, type AccessProfile, type SalesGoal, type TeamMember } from '../services/teamApi';

function percentage(value: number): string { return (value / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 }); }
function currency(value: number): string { return (value / 100).toLocaleString('pt-BR', { currency: 'BRL', style: 'currency' }); }

export function Team() {
  const { user } = useAuth(); const isAdmin = user?.role === 'ADMIN' || user?.permissions?.includes('ADMIN') || user?.permissions?.includes('TEAM_WRITE');
  const [members, setMembers] = useState<TeamMember[]>([]); const [profiles, setProfiles] = useState<AccessProfile[]>([]); const [goals, setGoals] = useState<SalesGoal[]>([]); const [error, setError] = useState<string | null>(null); const [notice, setNotice] = useState<string | null>(null);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalForm, setGoalForm] = useState({ scope: 'COMPANY', sellerId: '', referenceMonth: new Date().toISOString().substring(0, 7), targetCents: '' });
  
  async function load() { if (!isAdmin) return; setError(null); try { const [nextMembers, nextProfiles, nextGoals] = await Promise.all([listMembers(), listProfiles(), listGoals()]); setMembers(nextMembers); setProfiles(nextProfiles); setGoals(nextGoals); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível carregar a equipe.'); } }
  
  useEffect(() => { void load(); }, [isAdmin]);
  
  if (!isAdmin) return <div className="space-y-6"><PageHeader eyebrow="Equipe e acesso" title="Acesso restrito" description="Somente administradores podem gerenciar a equipe e as permissões." /><div role="alert" className="rounded-2xl border border-warning/20 bg-warning/10 px-4 py-4 text-sm font-medium text-textSecondary">Você não tem permissão para gerenciar a equipe.</div></div>;
  
  const deactivate = async (member: TeamMember) => { if (!window.confirm(`Desativar ${member.name}? As sessões ativas serão revogadas.`)) return; try { const updated = await deactivateMember(member.id); setMembers((current) => current.map((item) => item.id === updated.id ? updated : item)); setNotice('Membro desativado e sessões revogadas.'); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível desativar o membro.'); } };
  const reset = async (member: TeamMember) => { if (member.emailNormalized === null) { setError('Este membro não possui e-mail cadastrado.'); return; } try { setNotice(await requestMemberPasswordReset(member.emailNormalized)); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível solicitar a redefinição.'); } };
  const remove = async (member: TeamMember) => { if (!window.confirm(`Excluir permanentemente ${member.name}? Esta ação não pode ser desfeita.`)) return; try { await deleteMember(member.id); setMembers((current) => current.filter((item) => item.id !== member.id)); setNotice('Membro excluído com sucesso.'); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível excluir o membro.'); } };

  const handleGoalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGoal(true);
    try {
      const cents = Math.round(Number(goalForm.targetCents.replace(',', '.')) * 100);
      if (isNaN(cents) || cents <= 0) throw new Error('Valor inválido.');
      const newGoal = await createGoal({
        referenceMonth: `${goalForm.referenceMonth}-01T00:00:00Z`,
        scope: goalForm.scope,
        sellerId: goalForm.scope === 'INDIVIDUAL' ? goalForm.sellerId : null,
        targetCents: cents
      });
      setGoals([newGoal, ...goals]);
      setShowGoalModal(false);
      setNotice('Meta cadastrada com sucesso.');
      setGoalForm({ scope: 'COMPANY', sellerId: '', referenceMonth: new Date().toISOString().substring(0, 7), targetCents: '' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Erro ao salvar meta.');
    } finally {
      setSavingGoal(false);
    }
  };

  const getSellerName = (id: string | null) => members.find(m => m.id === id)?.name || 'Desconhecido';
  
  return <div className="space-y-5 pb-24"><PageHeader eyebrow="Equipe e acesso" title="Pessoas, perfis e metas" description="Gerencie quem acessa a operação, suas funções, comissões e objetivos." />{error !== null ? <p role="alert" className="rounded-2xl border border-danger/20 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p> : null}{notice !== null ? <p role="status" className="rounded-2xl border border-success/20 bg-success/10 px-4 py-3 text-sm text-textSecondary">{notice}</p> : null}
    <SurfaceCard className="p-4 sm:p-6"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-display text-xl font-semibold text-textPrimary">Membros da equipe</h2><p className="mt-1 text-sm text-textSecondary">Desative acessos sem apagar o histórico da loja.</p></div><Link to="/team/new" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brandPrimary px-4 text-sm font-semibold text-white hover:bg-brandPrimary-hover">Adicionar membro</Link></div>
      <div className="mt-5 grid gap-3 lg:grid-cols-2">{members.length === 0 ? <p className="rounded-2xl bg-surface-alt px-4 py-5 text-sm text-textSecondary">Nenhum membro encontrado.</p> : members.map((member) => <article key={member.id} className="rounded-2xl border border-border bg-surface-alt/60 p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold text-textPrimary">{member.name}</h3><p className="mt-1 text-sm text-textSecondary">{member.emailNormalized ?? 'E-mail não cadastrado'}</p></div><span className={'rounded-full px-3 py-1 text-xs font-semibold ' + (member.active ? 'bg-success/10 text-success' : 'bg-surface-alt text-textMuted')}>{member.active ? 'Ativo' : 'Desativado'}</span></div><div className="mt-4 flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-brandPrimary-soft px-3 py-1 font-semibold text-brandPrimary">{member.role || 'Sem função'}</span><span className="rounded-full bg-surface px-3 py-1 text-textSecondary">Comissão {percentage(member.commissionRateBasisPoints)}%</span><span className="rounded-full bg-surface px-3 py-1 text-textSecondary">Desconto {member.discountLimitBasisPoints === null ? 'não definido' : `${percentage(member.discountLimitBasisPoints)}%`}</span></div><div className="mt-5 grid gap-2 sm:grid-cols-4"><Link to={`/team/${member.id}/edit`} aria-label={`Editar ${member.name}`} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-textSecondary hover:bg-surface-alt">Editar</Link><button className="min-h-11 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-textSecondary disabled:opacity-50" disabled={!member.active || member.emailNormalized === null} type="button" onClick={() => void reset(member)}>Redefinir</button><button className="min-h-11 rounded-xl border border-warning/30 bg-warning/5 px-3 text-sm font-semibold text-warning disabled:opacity-50" disabled={!member.active || member.id === user?.id} type="button" onClick={() => void deactivate(member)}>Desativar</button><button className="min-h-11 flex items-center justify-center rounded-xl border border-danger/30 bg-danger/5 px-3 text-sm font-semibold text-danger disabled:opacity-50" disabled={member.id === user?.id} type="button" onClick={() => void remove(member)} aria-label="Excluir"><Trash2 size={16} /></button></div></article>)}</div>
    </SurfaceCard><div className="grid gap-5 lg:grid-cols-2"><SurfaceCard className="p-4 sm:p-6"><h2 className="font-display text-xl font-semibold">Perfis de acesso</h2><div className="mt-4 space-y-3">{profiles.map((profile) => <div key={profile.id} className="rounded-2xl bg-surface-alt p-4"><p className="font-semibold text-textPrimary">{profile.name}</p><p className="mt-1 text-sm text-textSecondary">Desconto máximo: {profile.discountLimitBasisPoints === null ? 'não definido' : `${percentage(profile.discountLimitBasisPoints)}%`}</p></div>)}</div></SurfaceCard>
    
    <SurfaceCard className="p-4 sm:p-6">
      <div className="flex items-center justify-between mb-4"><h2 className="font-display text-xl font-semibold">Metas vigentes</h2>
      <button onClick={() => setShowGoalModal(true)} className="inline-flex items-center gap-2 rounded-xl bg-brandPrimary px-3 py-1.5 text-sm font-semibold text-white hover:bg-brandPrimary-hover"><Plus size={16}/> Nova Meta</button>
      </div><div className="space-y-3">{goals.length === 0 ? <p className="rounded-2xl bg-surface-alt px-4 py-5 text-sm text-textSecondary">Nenhuma meta cadastrada.</p> : goals.map((goal) => <div key={goal.id} className="rounded-2xl bg-surface-alt p-4"><p className="font-semibold text-textPrimary">{goal.scope === 'COMPANY' ? 'Meta Geral da Loja' : `Meta Individual: ${getSellerName(goal.sellerId)}`}</p><p className="mt-1 text-sm text-textSecondary">{new Date(goal.referenceMonth).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })} • {currency(goal.targetCents)}</p></div>)}</div>
    </SurfaceCard></div>

    {showGoalModal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
        <SurfaceCard className="w-full max-w-md p-6 relative">
          <button onClick={() => setShowGoalModal(false)} className="absolute right-4 top-4 text-textMuted hover:text-textPrimary"><X size={20} /></button>
          <h2 className="text-xl font-display font-semibold mb-6 text-textPrimary">Nova Meta de Venda</h2>
          <form onSubmit={handleGoalSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Tipo de Meta</label>
              <select value={goalForm.scope} onChange={e => setGoalForm({...goalForm, scope: e.target.value})} className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-textPrimary outline-none focus:border-brandPrimary focus:ring-2 focus:ring-brandPrimary/20">
                <option value="COMPANY">Meta Geral (Loja)</option>
                <option value="INDIVIDUAL">Meta Individual (Vendedor)</option>
              </select>
            </div>
            {goalForm.scope === 'INDIVIDUAL' && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Vendedor</label>
                <select required value={goalForm.sellerId} onChange={e => setGoalForm({...goalForm, sellerId: e.target.value})} className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-textPrimary outline-none focus:border-brandPrimary focus:ring-2 focus:ring-brandPrimary/20">
                  <option value="">Selecione...</option>
                  {members.filter(m => m.active).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Mês de Referência</label>
              <input required type="month" value={goalForm.referenceMonth} onChange={e => setGoalForm({...goalForm, referenceMonth: e.target.value})} className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-textPrimary outline-none focus:border-brandPrimary focus:ring-2 focus:ring-brandPrimary/20" />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Valor da Meta (R$)</label>
              <input required value={goalForm.targetCents} onChange={e => setGoalForm({...goalForm, targetCents: e.target.value})} className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-textPrimary outline-none focus:border-brandPrimary focus:ring-2 focus:ring-brandPrimary/20" placeholder="Ex: 50000,00" />
            </div>
            <div className="pt-4 flex justify-end gap-3 border-t border-border mt-6">
              <button type="button" onClick={() => setShowGoalModal(false)} className="px-5 py-2.5 rounded-xl border border-border text-sm font-semibold text-textSecondary hover:bg-surface-alt transition">Cancelar</button>
              <button type="submit" disabled={savingGoal} className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brandPrimary text-sm font-semibold text-white hover:bg-brandPrimary-hover disabled:opacity-50 transition">
                {savingGoal && <Loader2 size={16} className="animate-spin" />} Cadastrar Meta
              </button>
            </div>
          </form>
        </SurfaceCard>
      </div>
    )}

  </div>;
}
