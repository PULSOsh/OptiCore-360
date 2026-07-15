import { useEffect, useState } from 'react';
import { Plus, Search, Loader2, X, AlertCircle, FileText, CheckCircle2 } from 'lucide-react';
import { PageHeader, SurfaceCard, TableSkeleton, EmptyState } from '../components/PageChrome';
import { listInventory, createInventoryItem, requestReport, checkReportStatus, type InventoryItem } from '../services/inventoryApi';

export function Inventory() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [filtered, setFiltered] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const [generatingReport, setGeneratingReport] = useState(false);
  const [reportJobId, setReportJobId] = useState<string | null>(null);
  const [reportSuccess, setReportSuccess] = useState(false);

  const [form, setForm] = useState({
    code: '', name: '', category: 'FRAME', brand: '', stock: '0', minStock: '0', price: '0'
  });

  useEffect(() => {
    listInventory().then(data => { setItems(data); setFiltered(data); }).catch(e => setError(e.message)).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!reportJobId) return;
    const interval = setInterval(() => {
      checkReportStatus(reportJobId).then(res => {
        if (res.status === 'completed' && res.pdfBase64) {
          clearInterval(interval);
          setGeneratingReport(false);
          setReportJobId(null);
          setReportSuccess(true);
          setTimeout(() => setReportSuccess(false), 4000);
          
          // Trigger download
          const link = document.createElement('a');
          link.href = `data:application/pdf;base64,${res.pdfBase64}`;
          link.download = `estoque_${new Date().toISOString().substring(0, 10)}.pdf`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } else if (res.status === 'failed') {
          clearInterval(interval);
          setGeneratingReport(false);
          setReportJobId(null);
          alert('Erro ao gerar relatório de estoque.');
        }
      }).catch(err => {
        clearInterval(interval);
        setGeneratingReport(false);
        setReportJobId(null);
        console.error(err);
      });
    }, 2000);
    return () => clearInterval(interval);
  }, [reportJobId]);

  useEffect(() => {
    if (!search.trim()) { setFiltered(items); return; }
    const q = search.toLowerCase();
    setFiltered(items.filter(i => i.name.toLowerCase().includes(q) || i.code.toLowerCase().includes(q) || i.brand?.toLowerCase().includes(q)));
  }, [search, items]);

  const money = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v / 100);
  const fieldClass = "mt-1 block w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-textPrimary focus:border-brandPrimary focus:ring-2 focus:ring-brandPrimary/20 outline-none transition";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Omit<InventoryItem, 'id'> = {
        code: form.code, name: form.name, brand: form.brand || null,
        category: form.category as any,
        stock: parseInt(form.stock) || 0,
        minStock: parseInt(form.minStock) || 0,
        price: Math.round(Number(form.price.replace(',', '.')) * 100) || 0
      };
      const created = await createInventoryItem(payload);
      setItems(prev => [created, ...prev]);
      setShowAdd(false);
      setForm({ code: '', name: '', category: 'FRAME', brand: '', stock: '0', minStock: '0', price: '0' });
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  }

  async function handleGenerateReport() {
    if (generatingReport) return;
    setGeneratingReport(true);
    try {
      const res = await requestReport();
      setReportJobId(res.jobId);
    } catch (err) {
      setGeneratingReport(false);
      alert('Erro ao solicitar relatório.');
    }
  }

  const categoryLabels: Record<string, string> = { FRAME: 'Armação', LENS: 'Lente', SUNGLASSES: 'Solar', CONTACT_LENS: 'Lente de Contato', ACCESSORY: 'Acessório', SERVICE: 'Serviço' };

  return (
    <div className="space-y-6 pb-24">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader eyebrow="Operacional" title="Estoque" description="Gerencie produtos e controle de peças." />
        <div className="flex items-center gap-3">
          {reportSuccess && <span className="text-sm font-semibold text-success flex items-center gap-1"><CheckCircle2 size={16}/> Relatório pronto!</span>}
          <button onClick={handleGenerateReport} disabled={generatingReport} className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-textSecondary transition-all duration-300 hover:-translate-y-0.5 hover:shadow-sm hover:border-textMuted disabled:opacity-50 active:scale-95">
            {generatingReport ? <Loader2 size={18} className="animate-spin text-brandPrimary" /> : <FileText size={18} />} {generatingReport ? 'Processando...' : 'Gerar Relatório'}
          </button>
          <button onClick={() => setShowAdd(true)} className="inline-flex items-center gap-2 rounded-xl bg-brandPrimary px-5 py-2.5 text-sm font-semibold text-white shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_15px_30px_-15px_rgba(0,59,59,0.9)] hover:bg-brandPrimary-hover active:scale-95">
            <Plus size={18} /> Novo Produto
          </button>
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <SurfaceCard className="w-full max-w-2xl p-6 relative max-h-[90vh] overflow-y-auto">
            <button onClick={() => setShowAdd(false)} className="absolute right-4 top-4 text-textMuted hover:text-textPrimary"><X size={20} /></button>
            <h2 className="text-xl font-display font-semibold mb-6 text-textPrimary">Cadastrar Produto</h2>
            <form onSubmit={handleSubmit} className="space-y-6">
              
              <div className="rounded-2xl border border-border bg-surface-alt/50 p-5 space-y-4">
                <h3 className="text-sm font-display font-semibold text-textPrimary border-b border-border/50 pb-2 mb-4">Informações Básicas</h3>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="sm:col-span-2"><label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Nome do Produto</label><input required value={form.name} onChange={e => setForm({...form, name: e.target.value})} className={fieldClass} placeholder="Ex: Ray-Ban Aviator Clássico"/></div>
                  <div><label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Código / Barras</label><input required value={form.code} onChange={e => setForm({...form, code: e.target.value})} className={fieldClass} placeholder="Ex: 102938"/></div>
                  <div><label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Marca (Opcional)</label><input value={form.brand} onChange={e => setForm({...form, brand: e.target.value})} className={fieldClass} placeholder="Ex: Ray-Ban"/></div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Categoria</label>
                    <select value={form.category} onChange={e => setForm({...form, category: e.target.value})} className={fieldClass}>
                      {Object.entries(categoryLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-3 rounded-2xl border border-border bg-surface-alt/50 p-5">
                <div className="sm:col-span-3"><h3 className="text-sm font-display font-semibold text-textPrimary border-b border-border/50 pb-2">Controle e Precificação</h3></div>
                <div><label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Estoque Atual</label><input required type="number" min="0" value={form.stock} onChange={e => setForm({...form, stock: e.target.value})} className={fieldClass} /></div>
                <div><label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Estoque Mínimo</label><input required type="number" min="0" value={form.minStock} onChange={e => setForm({...form, minStock: e.target.value})} className={fieldClass} /></div>
                <div><label className="block text-xs font-semibold uppercase tracking-wider text-textMuted">Preço de Venda (R$)</label><input required value={form.price} onChange={e => setForm({...form, price: e.target.value})} className={fieldClass} placeholder="0,00"/></div>
              </div>
              
              <div className="sm:col-span-2 mt-4 flex justify-end gap-3 pt-4 border-t border-border">
                <button type="button" onClick={() => setShowAdd(false)} className="px-5 py-2.5 rounded-xl border border-border text-sm font-semibold text-textSecondary hover:bg-surface-alt transition">Cancelar</button>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brandPrimary text-sm font-semibold text-white hover:bg-brandPrimary-hover disabled:opacity-50 transition">
                  {saving && <Loader2 size={16} className="animate-spin" />} Cadastrar
                </button>
              </div>
            </form>
          </SurfaceCard>
        </div>
      )}

      <SurfaceCard className="p-4 sm:p-5">
        <div className="relative mb-6">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-textMuted" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por nome, código ou marca..." className="w-full rounded-2xl border border-border bg-surface-alt/50 py-3 pl-11 pr-4 text-sm text-textPrimary placeholder:text-textMuted focus:border-brandPrimary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-brandPrimary transition" />
        </div>

        {loading ? (
          <div className="p-4"><TableSkeleton rows={5} /></div>
        ) : error ? (
          <div className="flex h-40 flex-col items-center justify-center text-danger"><AlertCircle size={32} className="mb-2" />{error}</div>
        ) : filtered.length === 0 ? (
          <EmptyState title="Nenhum produto encontrado" description="Tente ajustar sua busca ou adicione um novo produto." className="border-0 bg-transparent" />
        ) : (
          <div className="overflow-x-auto animate-slide-up">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-surface-alt/50 text-textSecondary">
                <tr>
                  <th className="px-4 py-3 font-semibold rounded-l-xl">Código</th>
                  <th className="px-4 py-3 font-semibold">Produto</th>
                  <th className="px-4 py-3 font-semibold">Categoria</th>
                  <th className="px-4 py-3 font-semibold text-right">Estoque</th>
                  <th className="px-4 py-3 font-semibold text-right rounded-r-xl">Preço</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((item, index) => (
                  <tr key={item.id} style={{ animationDelay: `${index * 50}ms` }} className="group transition-all duration-300 hover:bg-surface-alt/70 hover:shadow-sm">
                    <td className="px-4 py-4 font-mono text-xs text-textMuted">{item.code}</td>
                    <td className="px-4 py-4">
                      <p className="font-semibold text-textPrimary">{item.name}</p>
                      {item.brand && <p className="text-xs text-textSecondary">{item.brand}</p>}
                    </td>
                    <td className="px-4 py-4"><span className="inline-flex rounded-full bg-surface-alt px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-textSecondary">{categoryLabels[item.category] || item.category}</span></td>
                    <td className="px-4 py-4 text-right">
                      <span className={`font-semibold ${item.stock <= item.minStock ? 'text-danger' : 'text-textPrimary'}`}>{item.stock}</span>
                      <p className="text-[10px] text-textMuted">Mín: {item.minStock}</p>
                    </td>
                    <td className="px-4 py-4 text-right font-semibold text-textPrimary">{money(item.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SurfaceCard>
    </div>
  );
}
