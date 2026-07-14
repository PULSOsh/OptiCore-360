import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, Save, Wrench, Plus, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader, SurfaceCard } from '../components/PageChrome';
import { createRepairOrder, listCustomers } from '../services/repairOrderApi';
import { createCustomer } from '../services/customerApi';
import { EMPTY_REGISTRATION_DRAFT } from '../customer/customerForm.types';

const field = 'mt-2 w-full rounded-2xl border border-border/70 bg-surface px-4 py-3 text-sm text-textPrimary outline-none transition placeholder:text-textMuted focus:border-brandPrimary focus:ring-2 focus:ring-brandPrimary/15';

function QuickCustomerModal({ onClose, onSuccess }: { onClose: () => void, onSuccess: (id: string, name: string, phone: string) => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (!name.trim() || !phone.trim()) { setError('Nome e telefone são obrigatórios.'); return; }
    setSaving(true);
    try {
      const draft = { ...EMPTY_REGISTRATION_DRAFT, personal: { ...EMPTY_REGISTRATION_DRAFT.personal, name: name.trim(), phone: phone.trim() } };
      const res = await createCustomer(draft);
      onSuccess(res.customer.id, res.customer.name, res.customer.phone);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao cadastrar.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <SurfaceCard className="w-full max-w-sm p-6 relative">
        <button onClick={onClose} className="absolute top-4 right-4 text-textMuted hover:text-textPrimary"><X size={20}/></button>
        <h2 className="font-display text-xl font-semibold mb-1">Cadastro Rápido</h2>
        <p className="text-sm text-textSecondary mb-5">Adicione o cliente básico para gerar a OS.</p>
        
        {error && <div className="mb-4 text-sm text-danger bg-danger/10 p-3 rounded-xl">{error}</div>}
        
        <div className="space-y-4">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-[0.24em] text-textMuted">Nome Completo</span>
            <input value={name} onChange={e => setName(e.target.value)} className={field} placeholder="Ex: João da Silva"/>
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-[0.24em] text-textMuted">Telefone (WhatsApp)</span>
            <input value={phone} onChange={e => setPhone(e.target.value)} className={field} placeholder="(85) 99999-9999"/>
          </label>
        </div>
        
        <div className="mt-6 flex gap-3">
          <button onClick={onClose} className="flex-1 rounded-full border border-border py-2 text-sm font-semibold hover:bg-surface-alt">Cancelar</button>
          <button onClick={() => void submit()} disabled={saving} className="flex-1 rounded-full bg-brandPrimary py-2 text-sm font-semibold text-white hover:bg-brandPrimary-hover flex items-center justify-center gap-2">
            {saving ? <Loader2 size={16} className="animate-spin" /> : null} Salvar
          </button>
        </div>
      </SurfaceCard>
    </div>
  );
}

export function NewRepairOrder() { 
  const navigate=useNavigate(); 
  const [customers,setCustomers]=useState<Array<{id:string;name:string;phone:string}>>([]); 
  const [saving,setSaving]=useState(false); 
  const [message,setMessage]=useState(''); 
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [form,setForm]=useState({customerId:'',itemType:'COMPLETE_GLASSES',itemDescription:'',reportedIssue:'',intakeCondition:'',assignedTo:'',expectedReadyAt:'',estimate:'0',notes:''}); 
  
  useEffect(()=>{void listCustomers().then(setCustomers).catch(()=>setMessage('Não foi possível carregar os clientes.'));},[]); 
  
  const change=(key:keyof typeof form,value:string)=>setForm(current=>({...current,[key]:value})); 
  
  async function submit(){
    if(!form.customerId||!form.itemDescription.trim()||!form.reportedIssue.trim()){setMessage('Selecione o cliente e informe a peça e o defeito.');return;}
    setSaving(true);setMessage('');
    try{
      await createRepairOrder({...form,estimateCents:Math.round(Number(form.estimate.replace(',','.'))*100)});
      navigate('/os');
    }catch(error){
      setMessage(error instanceof Error?error.message:'Não foi possível registrar a OS.');
    }finally{
      setSaving(false);
    }
  } 
  
  return <div className="space-y-6 pb-28">
    <PageHeader eyebrow="OS · Recebimento" title="Nova OS de conserto" description="Registre o atendimento por etapas, com todas as informações essenciais para a oficina."/>
    
    {showQuickAdd && <QuickCustomerModal onClose={() => setShowQuickAdd(false)} onSuccess={(id, name, phone) => { setCustomers(prev => [...prev, { id, name, phone }]); change('customerId', id); setShowQuickAdd(false); }} />}
    
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-5">
        <SurfaceCard className="p-5 sm:p-7">
          <div className="mb-6"><p className="text-xs font-semibold uppercase tracking-[0.28em] text-brandPrimary">Etapa 1</p><h2 className="mt-2 font-display text-2xl font-semibold text-textPrimary">Recebimento e cliente</h2><p className="mt-2 text-sm text-textSecondary">Identifique quem deixou a peça e o que chegou à loja.</p></div>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-semibold uppercase tracking-[0.24em] text-textMuted">Cliente <b className="text-danger">*</b></span>
                <button type="button" onClick={() => setShowQuickAdd(true)} className="text-xs font-semibold text-brandPrimary hover:text-brandPrimary-hover flex items-center gap-1"><Plus size={12}/> Novo Cliente</button>
              </div>
              <select value={form.customerId} onChange={e=>change('customerId',e.target.value)} className={field.replace('mt-2 ', '')}><option value="">Selecione o cliente</option>{customers.map(customer=><option value={customer.id} key={customer.id}>{customer.name} · {customer.phone}</option>)}</select>
            </label>
            <label className="block"><span className="text-xs font-semibold uppercase tracking-[0.24em] text-textMuted">Item recebido <b className="text-danger">*</b></span><select value={form.itemType} onChange={e=>change('itemType',e.target.value)} className={field}><option value="COMPLETE_GLASSES">Óculos completo</option><option value="FRAME">Armação</option><option value="LENS">Lente</option><option value="OTHER">Outro</option></select></label>
            <label className="block"><span className="text-xs font-semibold uppercase tracking-[0.24em] text-textMuted">Identificação da peça <b className="text-danger">*</b></span><input value={form.itemDescription} onChange={e=>change('itemDescription',e.target.value)} placeholder="Marca, cor, modelo ou referência" className={field}/></label>
            <label className="block sm:col-span-2"><span className="text-xs font-semibold uppercase tracking-[0.24em] text-textMuted">Defeito relatado <b className="text-danger">*</b></span><textarea rows={4} value={form.reportedIssue} onChange={e=>change('reportedIssue',e.target.value)} placeholder="Descreva o que o cliente informou" className={field}/></label>
            <label className="block sm:col-span-2"><span className="text-xs font-semibold uppercase tracking-[0.24em] text-textMuted">Estado de entrada</span><textarea rows={3} value={form.intakeCondition} onChange={e=>change('intakeCondition',e.target.value)} placeholder="Riscos, peças faltantes, condição das lentes..." className={field}/></label>
          </div>
        </SurfaceCard>
        <SurfaceCard className="p-5 sm:p-7">
          <div className="mb-6"><p className="text-xs font-semibold uppercase tracking-[0.28em] text-brandPrimary">Etapa 2 · opcional</p><h2 className="mt-2 font-display text-2xl font-semibold text-textPrimary">Oficina e previsão</h2><p className="mt-2 text-sm text-textSecondary">Esses dados orientam a execução e a comunicação com o cliente.</p></div>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block"><span className="text-xs font-semibold uppercase tracking-[0.24em] text-textMuted">Responsável</span><input value={form.assignedTo} onChange={e=>change('assignedTo',e.target.value)} placeholder="Quem fará a análise" className={field}/></label>
            <label className="block"><span className="text-xs font-semibold uppercase tracking-[0.24em] text-textMuted">Previsão de entrega</span><input type="date" value={form.expectedReadyAt} onChange={e=>change('expectedReadyAt',e.target.value)} className={field}/></label>
            <label className="block"><span className="text-xs font-semibold uppercase tracking-[0.24em] text-textMuted">Orçamento estimado</span><input value={form.estimate} onChange={e=>change('estimate',e.target.value)} inputMode="decimal" placeholder="0,00" className={field}/></label>
            <label className="block"><span className="text-xs font-semibold uppercase tracking-[0.24em] text-textMuted">Observações internas</span><input value={form.notes} onChange={e=>change('notes',e.target.value)} placeholder="Opcional" className={field}/></label>
          </div>
        </SurfaceCard>
      </div>
      <aside>
        <SurfaceCard className="p-5 xl:sticky xl:top-6">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-brandPrimary-soft text-brandPrimary"><Wrench size={18}/></div>
          <h2 className="mt-4 font-display text-xl font-semibold">Pronta para receber</h2>
          <p className="mt-2 text-sm leading-6 text-textSecondary">A OS começa como recebida e seguirá para análise, aprovação e execução.</p>
          <div className="mt-5 rounded-2xl bg-surface-alt/70 p-4 text-sm text-textSecondary"><CheckCircle2 size={17} className="mb-2 text-success"/>Cliente, item e defeito são obrigatórios.</div>
        </SurfaceCard>
      </aside>
    </div>
    {message?<div role="alert" className="rounded-2xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm font-medium text-danger">{message}</div>:null}
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border/70 bg-surface/95 px-4 py-3 backdrop-blur lg:left-80">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
        <button type="button" onClick={()=>navigate('/os')} className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-3 text-sm font-semibold text-textSecondary hover:bg-surface-alt"><ArrowLeft size={17}/> Cancelar</button>
        <button type="button" disabled={saving} onClick={()=>void submit()} className="inline-flex items-center gap-2 rounded-full bg-brandPrimary px-5 py-3 text-sm font-semibold text-white transition hover:bg-brandPrimary-hover disabled:opacity-60">{saving?<Loader2 size={17} className="animate-spin"/>:<Save size={17}/>}{saving?'Registrando...':'Registrar OS'}</button>
      </div>
    </div>
  </div> 
}