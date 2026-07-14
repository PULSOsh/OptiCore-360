import { useEffect, useState } from 'react';
import { Stethoscope, Plus, Search, Loader2, X, AlertCircle, MapPin, Phone, Mail, FileText, Pencil, Trash2 } from 'lucide-react';
import { PageHeader, SurfaceCard } from '../components/PageChrome';
import { listProfessionals, createProfessional, updateProfessional, deleteProfessional, type Professional } from '../services/professionalApi';

export function Professionals() {
  const [items, setItems] = useState<Professional[]>([]);
  const [filtered, setFiltered] = useState<Professional[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const defaultForm = {
    name: '', origin: 'EXTERNAL', specialty: '', registration: '', phone: '', email: '', clinicName: '', address: ''
  };
  const [form, setForm] = useState(defaultForm);

  useEffect(() => {
    listProfessionals().then(data => { setItems(data); setFiltered(data); }).catch(e => setError(e.message)).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!search.trim()) { setFiltered(items); return; }
    const q = search.toLowerCase();
    setFiltered(items.filter(i => i.name.toLowerCase().includes(q) || i.clinicName?.toLowerCase().includes(q) || i.specialty?.toLowerCase().includes(q)));
  }, [search, items]);

  const fieldClass = "mt-1 block w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-textPrimary focus:border-brandPrimary focus:ring-2 focus:ring-brandPrimary/20 outline-none transition";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        origin: form.origin as any,
        specialty: form.specialty.trim() || null,
        registration: form.registration.trim() || null,
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        clinicName: form.clinicName.trim() || null,
        address: form.address.trim() || null,
      };

      if (editingId) {
        const updated = await updateProfessional(editingId, payload);
        setItems(prev => prev.map(i => i.id === updated.id ? updated : i));
      } else {
        const created = await createProfessional(payload);
        setItems(prev => [created, ...prev]);
      }
      setShowAdd(false);
      setEditingId(null);
      setForm(defaultForm);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  }

  const handleEdit = (p: Professional) => {
    setForm({
      name: p.name,
      origin: p.origin,
      specialty: p.specialty || '',
      registration: p.registration || '',
      phone: p.phone || '',
      email: p.email || '',
      clinicName: p.clinicName || '',
      address: p.address || ''
    });
    setEditingId(p.id);
    setShowAdd(true);
  };

  const handleDelete = async (p: Professional) => {
    if (!window.confirm(`Excluir ${p.name}?`)) return;
    try {
      await deleteProfessional(p.id);
      setItems(prev => prev.filter(i => i.id !== p.id));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erro ao excluir');
    }
  };

  return (
    <div className="space-y-6 pb-24">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader eyebrow="Inteligência" title="Médicos e Receitadores" description="Cadastro de oftalmologistas e optometristas." />
        <button onClick={() => { setForm(defaultForm); setEditingId(null); setShowAdd(true); }} className="inline-flex items-center gap-2 rounded-xl bg-brandPrimary px-5 py-2.5 text-sm font-semibold text-white hover:bg-brandPrimary-hover transition">
          <Plus size={18} /> Novo Profissional
        </button>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <SurfaceCard className="w-full max-w-2xl p-6 relative max-h-[90vh] overflow-y-auto">
            <button onClick={() => setShowAdd(false)} className="absolute right-4 top-4 text-textMuted hover:text-textPrimary"><X size={20} /></button>
            <h2 className="text-xl font-display font-semibold mb-6 text-textPrimary">{editingId ? 'Editar Profissional' : 'Cadastrar Profissional'}</h2>
            <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Nome Completo</label>
                <input required value={form.name} onChange={e => setForm({...form, name: e.target.value})} className={fieldClass} placeholder="Ex: Dr. João Silva"/>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Vínculo</label>
                <select value={form.origin} onChange={e => setForm({...form, origin: e.target.value})} className={fieldClass}>
                  <option value="EXTERNAL">Externo (Outra Clínica)</option>
                  <option value="INTERNAL">Interno (Gabinete da Loja)</option>
                </select>
              </div>
              <div><label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Especialidade</label><input value={form.specialty} onChange={e => setForm({...form, specialty: e.target.value})} className={fieldClass} placeholder="Ex: Oftalmologista"/></div>
              <div><label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">CRM/CBO (Registro)</label><input value={form.registration} onChange={e => setForm({...form, registration: e.target.value})} className={fieldClass} placeholder="Registro profissional"/></div>
              <div><label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Clínica/Consultório</label><input value={form.clinicName} onChange={e => setForm({...form, clinicName: e.target.value})} className={fieldClass} placeholder="Nome do local de atendimento"/></div>
              <div><label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Telefone</label><input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} className={fieldClass} /></div>
              <div><label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">E-mail</label><input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} className={fieldClass} /></div>
              <div className="sm:col-span-2"><label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Endereço</label><input value={form.address} onChange={e => setForm({...form, address: e.target.value})} className={fieldClass} placeholder="Rua, Número, Bairro"/></div>
              
              <div className="sm:col-span-2 mt-4 flex justify-end gap-3 pt-4 border-t border-border">
                <button type="button" onClick={() => setShowAdd(false)} className="px-5 py-2.5 rounded-xl border border-border text-sm font-semibold text-textSecondary hover:bg-surface-alt transition">Cancelar</button>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brandPrimary text-sm font-semibold text-white hover:bg-brandPrimary-hover disabled:opacity-50 transition">
                  {saving && <Loader2 size={16} className="animate-spin" />} Salvar
                </button>
              </div>
            </form>
          </SurfaceCard>
        </div>
      )}

      <SurfaceCard className="p-4 sm:p-5">
        <div className="relative mb-6">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-textMuted" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por nome, especialidade ou clínica..." className="w-full rounded-2xl border border-border bg-surface-alt/50 py-3 pl-11 pr-4 text-sm text-textPrimary placeholder:text-textMuted focus:border-brandPrimary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-brandPrimary transition" />
        </div>

        {loading ? (
          <div className="flex h-40 items-center justify-center"><Loader2 size={32} className="animate-spin text-brandPrimary" /></div>
        ) : error ? (
          <div className="flex h-40 flex-col items-center justify-center text-danger"><AlertCircle size={32} className="mb-2" />{error}</div>
        ) : filtered.length === 0 ? (
          <div className="flex h-40 flex-col items-center justify-center text-textMuted"><Stethoscope size={48} className="mb-4 opacity-50" /><p>Nenhum profissional encontrado.</p></div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map(item => (
              <div key={item.id} className="rounded-2xl border border-border bg-surface p-4 hover:border-brandPrimary/30 transition group flex flex-col">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex gap-3 items-center">
                    <div className={`grid h-10 w-10 place-items-center rounded-full ${item.origin === 'INTERNAL' ? 'bg-brandPrimary-soft text-brandPrimary' : 'bg-surface-alt text-textSecondary'}`}>
                      <Stethoscope size={18} />
                    </div>
                    <div>
                      <h3 className="font-semibold text-textPrimary leading-tight">{item.name}</h3>
                      <p className="text-xs text-textMuted">{item.specialty || 'Clínico Geral'}</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-sm text-textSecondary flex-grow mb-4">
                  {item.clinicName && <div className="flex items-center gap-2"><MapPin size={14} className="text-textMuted"/> <span className="truncate">{item.clinicName}</span></div>}
                  {item.registration && <div className="flex items-center gap-2"><FileText size={14} className="text-textMuted"/> {item.registration}</div>}
                  {item.phone && <div className="flex items-center gap-2"><Phone size={14} className="text-textMuted"/> {item.phone}</div>}
                </div>

                <div className="pt-4 border-t border-border flex justify-between items-center mt-auto">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-textMuted px-2 py-1 bg-surface-alt rounded-lg">
                    {item.origin === 'INTERNAL' ? 'Gabinete Interno' : 'Externo'}
                  </span>
                  
                  <div className="flex gap-1">
                    <button onClick={() => handleEdit(item)} className="p-1.5 text-textMuted hover:text-textPrimary hover:bg-surface-alt rounded-lg transition"><Pencil size={16}/></button>
                    <button onClick={() => handleDelete(item)} className="p-1.5 text-textMuted hover:text-danger hover:bg-danger/10 rounded-lg transition"><Trash2 size={16}/></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>
    </div>
  );
}
