import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Calendar, Loader2, Megaphone, Pencil, Plus, Trash2, ToggleLeft, ToggleRight, X, Clock, CheckCircle2, Tag } from 'lucide-react';
import { PageHeader, SurfaceCard } from '../components/PageChrome';
import { createCampaign, deleteCampaign, listCampaigns, updateCampaign, type Campaign } from '../services/campaignApi';

export function Campaigns() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  
  const [activeTab, setActiveTab] = useState<'ACTIVE' | 'SCHEDULED' | 'EXPIRED'>('ACTIVE');

  const [form, setForm] = useState({
    name: '',
    description: '',
    multiplier: 1.0,
    affectsCommissions: true,
    startsAt: '',
    endsAt: '',
    targetCategory: '',
    targetBrand: '',
  });

  const load = async () => {
    try {
      setCampaigns(await listCampaigns());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar campanhas');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const resetForm = () => {
    setForm({ name: '', description: '', multiplier: 1.0, affectsCommissions: true, startsAt: '', endsAt: '', targetCategory: '', targetBrand: '' });
    setEditingId(null);
    setShowForm(false);
  };

  const handleEdit = (campaign: Campaign) => {
    setForm({
      name: campaign.name,
      description: campaign.description ?? '',
      multiplier: campaign.multiplier,
      affectsCommissions: campaign.affectsCommissions ?? true,
      startsAt: campaign.startsAt ? new Date(campaign.startsAt).toISOString().split('T')[0] : '',
      endsAt: campaign.endsAt ? new Date(campaign.endsAt).toISOString().split('T')[0] : '',
      targetCategory: campaign.targetCategory ?? '',
      targetBrand: campaign.targetBrand ?? '',
    });
    setEditingId(campaign.id);
    setShowForm(true);
  };

  const handleToggle = async (campaign: Campaign) => {
    try {
      const updated = await updateCampaign(campaign.id, { active: !campaign.active });
      setCampaigns(current => current.map(c => c.id === updated.id ? updated : c));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao alternar status');
    }
  };

  const handleDelete = async (campaign: Campaign) => {
    if (!window.confirm(`Excluir campanha "${campaign.name}" permanentemente?`)) return;
    try {
      await deleteCampaign(campaign.id);
      setCampaigns(current => current.filter(c => c.id !== campaign.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao excluir campanha');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: form.name,
        description: form.description || undefined,
        multiplier: Number(form.multiplier),
        affectsCommissions: form.affectsCommissions,
        startsAt: form.startsAt || undefined,
        endsAt: form.endsAt || undefined,
        targetCategory: form.targetCategory || undefined,
        targetBrand: form.targetBrand || undefined,
      };

      if (editingId) {
        const updated = await updateCampaign(editingId, payload);
        setCampaigns(current => current.map(c => c.id === updated.id ? updated : c));
      } else {
        const created = await createCampaign(payload);
        setCampaigns(current => [created, ...current]);
      }
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar campanha');
    } finally {
      setSaving(false);
    }
  };

  const INPUT_CLASS = "mt-1 block w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-textPrimary focus:border-brandPrimary focus:ring-2 focus:ring-brandPrimary/20";

  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const getCampaignStatus = (c: Campaign) => {
    if (!c.active) return 'INACTIVE';
    const start = c.startsAt ? new Date(c.startsAt) : null;
    const end = c.endsAt ? new Date(c.endsAt) : null;
    if (start) start.setHours(0, 0, 0, 0);
    if (end) end.setHours(23, 59, 59, 999);

    if (end && end < now) return 'EXPIRED';
    if (start && start > now) return 'SCHEDULED';
    return 'ACTIVE';
  };

  const activeCampaigns = campaigns.filter(c => getCampaignStatus(c) === 'ACTIVE');
  const scheduledCampaigns = campaigns.filter(c => getCampaignStatus(c) === 'SCHEDULED');
  const expiredCampaigns = campaigns.filter(c => getCampaignStatus(c) === 'EXPIRED' || getCampaignStatus(c) === 'INACTIVE');

  const visibleCampaigns = activeTab === 'ACTIVE' ? activeCampaigns 
    : activeTab === 'SCHEDULED' ? scheduledCampaigns 
    : expiredCampaigns;

  return (
    <div className="space-y-6 pb-24">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader eyebrow="Inteligência" title="Campanhas" description="Crie campanhas direcionadas para alavancar suas vendas." />
        {!showForm && (
          <button onClick={() => setShowForm(true)} className="flex items-center justify-center gap-2 rounded-xl bg-brandPrimary px-5 py-2.5 text-sm font-semibold text-white hover:bg-brandPrimary-hover shadow-lg shadow-brandPrimary/30 transition-transform active:scale-95">
            <Plus size={18} /> Nova Campanha
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-danger/20 bg-danger/10 p-4 text-sm text-danger animate-in fade-in slide-in-from-top-2">
          {error}
        </div>
      )}

      {showForm && (
        <SurfaceCard className="p-5 sm:p-6 mb-6 border-brandPrimary/30 shadow-2xl shadow-brandPrimary/5 animate-in zoom-in-95 duration-200">
          <div className="flex items-center justify-between mb-6 border-b border-border/50 pb-4">
            <h3 className="text-xl font-display font-semibold text-textPrimary flex items-center gap-2">
              <Megaphone className="text-brandPrimary" />
              {editingId ? 'Editar Campanha' : 'Configurar Nova Campanha'}
            </h3>
            <button onClick={resetForm} className="text-textMuted hover:text-textPrimary p-2 rounded-full hover:bg-surface-alt transition-colors"><X size={20} /></button>
          </div>
          <form onSubmit={handleSubmit} className="grid gap-6 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Nome da Campanha</label>
              <input required value={form.name} onChange={e => setForm({...form, name: e.target.value})} className={INPUT_CLASS} placeholder="Ex: Mês das Lentes Solares" />
            </div>
            
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Descrição (Opcional)</label>
              <textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} className={INPUT_CLASS} placeholder="Regras da campanha..." rows={2} />
            </div>

            <div className="sm:col-span-2 rounded-xl bg-brandPrimary/5 p-4 border border-brandPrimary/10">
              <h4 className="text-sm font-semibold text-textPrimary mb-3 flex items-center gap-2"><Tag size={16} className="text-brandPrimary" /> Direcionamento (Opcional)</h4>
              <p className="text-xs text-textSecondary mb-4">Se preenchido, a campanha só será válida para os produtos que baterem com estas regras.</p>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Categoria Alvo</label>
                  <input value={form.targetCategory} onChange={e => setForm({...form, targetCategory: e.target.value})} className={INPUT_CLASS} placeholder="Ex: Armação, Lente..." />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Marca Alvo</label>
                  <input value={form.targetBrand} onChange={e => setForm({...form, targetBrand: e.target.value})} className={INPUT_CLASS} placeholder="Ex: Varilux, Ray-Ban..." />
                </div>
              </div>
            </div>
            
            <div className="flex flex-col justify-center">
              <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted mb-2">Poder do Multiplicador</label>
              <div className="flex items-center gap-3">
                <input type="number" step="0.1" min="0.1" required value={form.multiplier} onChange={e => setForm({...form, multiplier: Number(e.target.value)})} className={`${INPUT_CLASS} text-lg font-bold text-brandPrimary w-32`} />
                <span className="text-sm font-semibold text-textSecondary">x Comissão Base</span>
              </div>
            </div>
            
            <div className="flex flex-col justify-center bg-surface-alt p-4 rounded-xl border border-border">
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => setForm({...form, affectsCommissions: !form.affectsCommissions})} className={`p-1 rounded-lg ${form.affectsCommissions ? 'text-brandPrimary' : 'text-textMuted'}`}>
                  {form.affectsCommissions ? <ToggleRight size={28} /> : <ToggleLeft size={28} />}
                </button>
                <div>
                  <span className="block text-sm font-semibold text-textPrimary">Gerar Bônus Financeiro</span>
                  <span className="block text-xs text-textSecondary mt-0.5 leading-tight">Se ativo, o vendedor ganha mais. Se inativo, serve só para pontuação de metas.</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:col-span-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Data de Início</label>
                <input type="date" value={form.startsAt} onChange={e => setForm({...form, startsAt: e.target.value})} className={INPUT_CLASS} />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Data de Encerramento</label>
                <input type="date" value={form.endsAt} onChange={e => setForm({...form, endsAt: e.target.value})} className={INPUT_CLASS} />
              </div>
            </div>

            <div className="sm:col-span-2 mt-2 flex justify-end gap-3 pt-4 border-t border-border/50">
              <button type="button" onClick={resetForm} className="px-5 py-2.5 text-sm font-semibold text-textSecondary hover:bg-surface-alt rounded-xl border border-border transition-colors">
                Cancelar
              </button>
              <button type="submit" disabled={saving} className="flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-brandPrimary hover:bg-brandPrimary-hover rounded-xl shadow-lg shadow-brandPrimary/20 disabled:opacity-50 transition-all active:scale-95">
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Megaphone size={16} />}
                {editingId ? 'Salvar Alterações' : 'Lançar Campanha'}
              </button>
            </div>
          </form>
        </SurfaceCard>
      )}

      {!loading && !showForm && (
        <div className="flex p-1 bg-surface-alt rounded-xl w-fit border border-border/50">
          <button onClick={() => setActiveTab('ACTIVE')} className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-all ${activeTab === 'ACTIVE' ? 'bg-surface text-brandPrimary shadow-sm' : 'text-textSecondary hover:text-textPrimary'}`}>
            <Megaphone size={16} /> Em Andamento ({activeCampaigns.length})
          </button>
          <button onClick={() => setActiveTab('SCHEDULED')} className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-all ${activeTab === 'SCHEDULED' ? 'bg-surface text-brandPrimary shadow-sm' : 'text-textSecondary hover:text-textPrimary'}`}>
            <Clock size={16} /> Agendadas ({scheduledCampaigns.length})
          </button>
          <button onClick={() => setActiveTab('EXPIRED')} className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-all ${activeTab === 'EXPIRED' ? 'bg-surface text-brandPrimary shadow-sm' : 'text-textSecondary hover:text-textPrimary'}`}>
            <CheckCircle2 size={16} /> Finalizadas ({expiredCampaigns.length})
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="animate-spin text-brandPrimary" size={32} />
        </div>
      ) : visibleCampaigns.length === 0 && !showForm ? (
        <SurfaceCard className="flex flex-col items-center justify-center py-20 text-center border-dashed border-2">
          <div className="w-16 h-16 rounded-full bg-brandPrimary/10 flex items-center justify-center mb-4">
            {activeTab === 'SCHEDULED' ? <Clock className="text-brandPrimary" size={32} /> : 
             activeTab === 'EXPIRED' ? <CheckCircle2 className="text-brandPrimary" size={32} /> : 
             <Megaphone className="text-brandPrimary" size={32} />}
          </div>
          <h3 className="text-lg font-semibold text-textPrimary">Nenhuma campanha {activeTab === 'ACTIVE' ? 'ativa' : activeTab === 'SCHEDULED' ? 'agendada' : 'finalizada'}</h3>
          <p className="mt-2 text-sm text-textSecondary max-w-sm">
            {activeTab === 'ACTIVE' ? 'Crie campanhas direcionadas para incendiar as vendas da sua equipe.' : 'Nenhum registro encontrado nesta categoria.'}
          </p>
        </SurfaceCard>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visibleCampaigns.map(campaign => {
            const isPower = campaign.multiplier >= 2;
            return (
            <SurfaceCard key={campaign.id} className={`p-0 overflow-hidden flex flex-col transition-all duration-300 hover:shadow-xl ${!campaign.active ? 'opacity-70 grayscale-[0.5]' : ''} ${isPower && activeTab === 'ACTIVE' ? 'ring-1 ring-amber-500/50 shadow-amber-500/10' : ''}`}>
              {/* Header/Banner */}
              <div className={`p-5 pb-4 ${isPower && activeTab === 'ACTIVE' ? 'bg-gradient-to-r from-amber-500/20 to-amber-600/5' : activeTab === 'SCHEDULED' ? 'bg-blue-500/10' : activeTab === 'EXPIRED' ? 'bg-surface-alt' : 'bg-brandPrimary/5'}`}>
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isPower && activeTab === 'ACTIVE' ? 'bg-amber-500/20 text-amber-600' : 'bg-brandPrimary/20 text-brandPrimary'}`}>
                      <Megaphone size={16} />
                    </div>
                    <h3 className="font-display font-bold text-lg text-textPrimary line-clamp-1" title={campaign.name}>{campaign.name}</h3>
                  </div>
                  <div className="flex gap-2">
                    <span className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-black shadow-sm ${isPower && activeTab === 'ACTIVE' ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-white' : 'bg-emerald-500 text-white'}`}>
                      <span className="opacity-80 font-normal">x</span>{campaign.multiplier}
                    </span>
                  </div>
                </div>
                
                <p className="text-sm text-textSecondary line-clamp-2 min-h-[40px]">
                  {campaign.description || 'Sem descrição.'}
                </p>
              </div>
              
              {/* Target Tags */}
              <div className="px-5 py-3 border-y border-border/50 bg-surface/50 flex flex-wrap gap-2">
                {(campaign.targetCategory || campaign.targetBrand) ? (
                  <>
                    <span className="text-[10px] font-bold text-textMuted uppercase tracking-wider w-full mb-1">Válido apenas para:</span>
                    {campaign.targetCategory && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-alt text-xs font-medium text-textPrimary border border-border">
                        <Tag size={12} className="text-brandPrimary" /> {campaign.targetCategory}
                      </span>
                    )}
                    {campaign.targetBrand && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-alt text-xs font-medium text-textPrimary border border-border">
                        <Tag size={12} className="text-brandPrimary" /> {campaign.targetBrand}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-[10px] font-bold text-textMuted uppercase tracking-wider">Válido para todo o catálogo</span>
                )}
              </div>
              
              {/* Footer */}
              <div className="p-5 pt-4 mt-auto flex items-center justify-between">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-textSecondary" title="Período">
                    <Calendar size={14} className="text-textMuted" />
                    <span>
                      {campaign.startsAt ? new Date(campaign.startsAt).toLocaleDateString('pt-BR') : 'Imediato'}
                      {' à '}
                      {campaign.endsAt ? new Date(campaign.endsAt).toLocaleDateString('pt-BR') : 'Indeterminado'}
                    </span>
                  </div>
                  {!campaign.affectsCommissions && (
                    <span className="text-[10px] font-semibold text-danger uppercase tracking-wider flex items-center gap-1">
                      <X size={10} /> Não bonifica
                    </span>
                  )}
                </div>
                
                <div className="flex items-center gap-1">
                  <button onClick={() => handleToggle(campaign)} className={`p-2 rounded-xl transition-colors ${campaign.active ? 'text-success hover:bg-success/10' : 'text-textMuted hover:bg-surface-alt'}`} title={campaign.active ? 'Desativar' : 'Ativar'}>
                    {campaign.active ? <ToggleRight size={22} /> : <ToggleLeft size={22} />}
                  </button>
                  <button onClick={() => handleEdit(campaign)} className="p-2 rounded-xl text-textSecondary hover:bg-surface-alt hover:text-textPrimary transition-colors" title="Editar">
                    <Pencil size={18} />
                  </button>
                  <button onClick={() => handleDelete(campaign)} className="p-2 rounded-xl text-danger/70 hover:bg-danger/10 hover:text-danger transition-colors" title="Excluir">
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            </SurfaceCard>
          )})}
        </div>
      )}
    </div>
  );
}
