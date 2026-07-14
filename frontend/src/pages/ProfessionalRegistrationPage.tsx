import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2, ArrowLeft } from 'lucide-react';
import { PageHeader, SurfaceCard } from '../components/PageChrome';
import { createProfessional, updateProfessional, listProfessionals } from '../services/professionalApi';

const fieldClass = 'mt-2 w-full rounded-2xl border border-border/70 bg-surface px-4 py-3 text-sm text-textPrimary outline-none transition placeholder:text-textMuted focus:border-brandPrimary focus:ring-2 focus:ring-brandPrimary/15';

export function ProfessionalRegistrationPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(!!id);
  
  const defaultForm = {
    name: '', origin: 'EXTERNAL', specialty: '', registration: '', phone: '', email: '', clinicName: '', address: ''
  };
  const [form, setForm] = useState(defaultForm);

  useEffect(() => {
    if (!id) return;
    async function load() {
      try {
        const list = await listProfessionals();
        const p = list.find(item => item.id === id);
        if (p) {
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
        } else {
          alert('Profissional não encontrado');
          navigate('/professionals');
        }
      } catch (err) {
        alert('Erro ao carregar profissional');
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [id, navigate]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, origin: form.origin as 'EXTERNAL' | 'INTERNAL' };
      if (id) {
        await updateProfessional(id, payload);
      } else {
        await createProfessional(payload);
      }
      navigate('/professionals');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="flex h-40 items-center justify-center"><Loader2 size={32} className="animate-spin text-brandPrimary" /></div>;
  }

  return (
    <div className="space-y-6 pb-24">
      <div className="flex items-center gap-4">
        <button onClick={() => navigate('/professionals')} className="grid h-10 w-10 place-items-center rounded-xl bg-surface hover:bg-surface-alt border border-border transition text-textSecondary hover:text-textPrimary">
          <ArrowLeft size={18} />
        </button>
        <PageHeader eyebrow="Inteligência" title={id ? 'Editar Profissional' : 'Novo Profissional'} description="Preencha os dados do médico ou receitador." />
      </div>

      <SurfaceCard className="p-6">
        <form onSubmit={handleSubmit} className="grid gap-6 sm:grid-cols-2">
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
            <button type="button" onClick={() => navigate('/professionals')} className="px-5 py-2.5 rounded-xl border border-border text-sm font-semibold text-textSecondary hover:bg-surface-alt transition">Cancelar</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brandPrimary text-sm font-semibold text-white hover:bg-brandPrimary-hover disabled:opacity-50 transition">
              {saving && <Loader2 size={16} className="animate-spin" />} Salvar Profissional
            </button>
          </div>
        </form>
      </SurfaceCard>
    </div>
  );
}
