import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Stethoscope, Plus, Search, Loader2, AlertCircle, MapPin, Phone, FileText, Pencil, Trash2 } from 'lucide-react';
import { PageHeader, SurfaceCard } from '../components/PageChrome';
import { listProfessionals, deleteProfessional, type Professional } from '../services/professionalApi';

export function Professionals() {
  const navigate = useNavigate();
  const [items, setItems] = useState<Professional[]>([]);
  const [filtered, setFiltered] = useState<Professional[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const data = await listProfessionals();
        setItems(data);
        setFiltered(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao carregar');
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  useEffect(() => {
    if (!search) {
      setFiltered(items);
      return;
    }
    const q = search.toLowerCase();
    setFiltered(items.filter(i => 
      i.name.toLowerCase().includes(q) || 
      i.specialty?.toLowerCase().includes(q) || 
      i.clinicName?.toLowerCase().includes(q)
    ));
  }, [search, items]);

  const handleEdit = (p: Professional) => {
    navigate(`/professionals/${p.id}/edit`);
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
        <button onClick={() => navigate('/professionals/new')} className="inline-flex items-center gap-2 rounded-xl bg-brandPrimary px-5 py-2.5 text-sm font-semibold text-white hover:bg-brandPrimary-hover transition">
          <Plus size={18} /> Novo Profissional
        </button>
      </div>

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
