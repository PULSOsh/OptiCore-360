import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Calendar, Loader2, Megaphone, Pencil, Plus, Trash2, ToggleLeft, ToggleRight, X } from 'lucide-react';
import { PageHeader, SurfaceCard } from '../components/PageChrome';
import { createCampaign, deleteCampaign, listCampaigns, updateCampaign, type Campaign } from '../services/campaignApi';

export function Campaigns() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  
  const [form, setForm] = useState({
    name: '',
    description: '',
    multiplier: 1.0,
    affectsCommissions: true,
    startsAt: '',
    endsAt: '',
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
    setForm({ name: '', description: '', multiplier: 1.0, affectsCommissions: true, startsAt: '', endsAt: '' });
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

  return (
    <div className="space-y-6 pb-24">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader eyebrow="Inteligência" title="Campanhas" description="Gerencie campanhas de comissão e incentivo." />
        {!showForm && (
          <button onClick={() => setShowForm(true)} className="flex items-center justify-center gap-2 rounded-xl bg-brandPrimary px-5 py-2.5 text-sm font-semibold text-white hover:bg-brandPrimary-hover">
            <Plus size={18} /> Nova Campanha
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-danger/20 bg-danger/10 p-4 text-sm text-danger">
          {error}
        </div>
      )}

      {showForm && (
        <SurfaceCard className="p-5 sm:p-6 mb-6 border-brandPrimary/30">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-semibold text-textPrimary">{editingId ? 'Editar Campanha' : 'Nova Campanha'}</h3>
            <button onClick={resetForm} className="text-textMuted hover:text-textPrimary p-1"><X size={20} /></button>
          </div>
          <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Nome da Campanha</label>
              <input required value={form.name} onChange={e => setForm({...form, name: e.target.value})} className={INPUT_CLASS} placeholder="Ex: Semana Varilux" />
            </div>
            
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Descrição (Opcional)</label>
              <input value={form.description} onChange={e => setForm({...form, description: e.target.value})} className={INPUT_CLASS} placeholder="Regras e detalhes da campanha" />
            </div>
            
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Multiplicador de Comissão</label>
              <input type="number" step="0.1" min="0.1" required value={form.multiplier} onChange={e => setForm({...form, multiplier: Number(e.target.value)})} className={INPUT_CLASS} />
              <p className="mt-1 text-xs text-textSecondary">Ex: 1.5 significa 50% de bônus na comissão.</p>
            </div>
            
            <div className="flex items-center gap-3 mt-4">
              <button type="button" onClick={() => setForm({...form, affectsCommissions: !form.affectsCommissions})} className={`p-1.5 rounded-lg ${form.affectsCommissions ? 'text-success hover:bg-success/10' : 'text-textMuted hover:bg-surface-alt'}`}>
                {form.affectsCommissions ? <ToggleRight size={24} /> : <ToggleLeft size={24} />}
              </button>
              <div>
                <span className="block text-sm font-semibold text-textPrimary">Aumenta Comissão do Vendedor</span>
                <span className="block text-xs text-textSecondary">Se desativado, o multiplicador não afetará as comissões, apenas as métricas.</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Início</label>
                <input type="date" value={form.startsAt} onChange={e => setForm({...form, startsAt: e.target.value})} className={INPUT_CLASS} />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Fim</label>
                <input type="date" value={form.endsAt} onChange={e => setForm({...form, endsAt: e.target.value})} className={INPUT_CLASS} />
              </div>
            </div>

            <div className="sm:col-span-2 mt-4 flex justify-end gap-3">
              <button type="button" onClick={resetForm} className="px-5 py-2.5 text-sm font-semibold text-textSecondary hover:bg-surface-alt rounded-xl border border-border">
                Cancelar
              </button>
              <button type="submit" disabled={saving} className="flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-brandPrimary hover:bg-brandPrimary-hover rounded-xl disabled:opacity-50">
                {saving && <Loader2 size={16} className="animate-spin" />}
                {editingId ? 'Salvar' : 'Criar Campanha'}
              </button>
            </div>
          </form>
        </SurfaceCard>
      )}

      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="animate-spin text-brandPrimary" size={32} />
        </div>
      ) : campaigns.length === 0 ? (
        <SurfaceCard className="flex flex-col items-center justify-center py-16 text-center">
          <Megaphone size={48} className="text-textMuted mb-4 opacity-50" />
          <h3 className="text-lg font-semibold text-textPrimary">Nenhuma campanha</h3>
          <p className="mt-2 text-sm text-textSecondary max-w-sm">Crie campanhas para incentivar vendas com multiplicadores de comissão.</p>
        </SurfaceCard>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {campaigns.map(campaign => (
            <SurfaceCard key={campaign.id} className={`p-5 flex flex-col ${campaign.active ? 'border-brandPrimary/20' : 'opacity-75'}`}>
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Megaphone size={18} className={campaign.active ? "text-brandPrimary" : "text-textMuted"} />
                  <h3 className="font-semibold text-textPrimary line-clamp-1" title={campaign.name}>{campaign.name}</h3>
                </div>
                <div className="flex gap-2">
                  {!campaign.affectsCommissions && (
                    <span className="flex items-center rounded-full bg-surface-alt px-2.5 py-0.5 text-[10px] font-bold text-textMuted uppercase tracking-wider">
                      Sem Comissão
                    </span>
                  )}
                  <span className="flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                    <span className="text-emerald-500">x</span>{campaign.multiplier}
                  </span>
                </div>
              </div>
              
              <p className="text-sm text-textSecondary line-clamp-2 flex-grow mb-4 min-h-[40px]">
                {campaign.description || 'Sem descrição.'}
              </p>
              
              <div className="mt-auto pt-4 border-t border-border flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs text-textMuted" title="Período">
                  <Calendar size={14} />
                  <span>
                    {campaign.startsAt ? new Date(campaign.startsAt).toLocaleDateString('pt-BR') : 'Início imediato'}
                    {' - '}
                    {campaign.endsAt ? new Date(campaign.endsAt).toLocaleDateString('pt-BR') : 'Sem fim definido'}
                  </span>
                </div>
                
                <div className="flex items-center gap-1">
                  <button onClick={() => handleToggle(campaign)} className={`p-1.5 rounded-lg ${campaign.active ? 'text-success hover:bg-success/10' : 'text-textMuted hover:bg-surface-alt'}`} title={campaign.active ? 'Desativar' : 'Ativar'}>
                    {campaign.active ? <ToggleRight size={20} /> : <ToggleLeft size={20} />}
                  </button>
                  <button onClick={() => handleEdit(campaign)} className="p-1.5 rounded-lg text-textSecondary hover:bg-surface-alt hover:text-textPrimary" title="Editar">
                    <Pencil size={18} />
                  </button>
                  <button onClick={() => handleDelete(campaign)} className="p-1.5 rounded-lg text-danger/70 hover:bg-danger/10 hover:text-danger" title="Excluir">
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            </SurfaceCard>
          ))}
        </div>
      )}
    </div>
  );
}
