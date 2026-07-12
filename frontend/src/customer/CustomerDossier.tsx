import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CalendarClock, Eye, FileText, MapPin, MessageCircle, Pencil, Plus, ReceiptText, Ruler, ShoppingBag } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';

import { EmptyState, PageHeader, SurfaceCard } from '../components/PageChrome';
import { getCustomer } from '../services/customerApi';
import type { Customer, TimelineEvent } from '../types';
import { translateSystemValue } from '../utils/translateSystemValue';

const DOSSIER_TAB = {
  OVERVIEW: 'overview',
  OPTICAL: 'optical',
  PRESCRIPTIONS: 'prescriptions',
  ORDERS: 'orders',
  OCCURRENCES: 'occurrences',
} as const;

type DossierTab = (typeof DOSSIER_TAB)[keyof typeof DOSSIER_TAB];

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function formatPhoneLink(phone: string) {
  const digits = phone.replace(/\D/g, '');
  const normalized = digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${normalized}`;
}

function formatDate(value?: string | null) {
  if (!value) return 'Não informado';
  return new Intl.DateTimeFormat('pt-BR').format(new Date(value));
}

function eventIcon(event: TimelineEvent) {
  if (event.type.includes('prescription')) return FileText;
  if (event.type.includes('measurement')) return Ruler;
  if (event.type.includes('order')) return ShoppingBag;
  if (event.type.includes('appointment')) return CalendarClock;
  return ReceiptText;
}

function Timeline({ events }: { events: TimelineEvent[] }) {
  if (!events.length) return <EmptyState title="Histórico ainda vazio" description="Novas receitas, compras, medições e retornos aparecerão aqui." />;
  return (
    <div className="space-y-3">
      {events.map((event) => {
        const Icon = eventIcon(event);
        return (
          <div key={event.id} className="flex gap-4 rounded-2xl border border-border/70 bg-surface px-4 py-4 sm:px-5">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-brandPrimary/10 text-brandPrimary"><Icon size={18} /></div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
                <h3 className="font-semibold text-textPrimary">{event.title}</h3>
                <span className="text-xs font-medium text-textMuted">{formatDate(event.occurredAt)}</span>
              </div>
              <p className="mt-1 text-sm text-textSecondary">{event.summary}</p>
              {event.status ? <span className="mt-2 inline-flex rounded-full bg-surface-alt px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-textMuted">{translateSystemValue(event.status)}</span> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function CustomerDossier() {
  const { customerId = '' } = useParams();
  const navigate = useNavigate();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<DossierTab>(DOSSIER_TAB.OVERVIEW);

  useEffect(() => {
    setLoading(true);
    getCustomer(customerId)
      .then(setCustomer)
      .catch(() => setError('Não foi possível carregar o dossiê deste cliente.'))
      .finally(() => setLoading(false));
  }, [customerId]);

  const address = useMemo(() => {
    if (!customer?.address) return 'Endereço não informado';
    const parts = [customer.address.street, customer.address.number, customer.address.neighborhood, customer.address.city, customer.address.state].filter(Boolean);
    return parts.join(', ') || `CEP ${customer.address.cep}`;
  }, [customer]);

  if (loading) return <div className="grid min-h-[50vh] place-items-center text-sm font-medium text-textMuted">Carregando dossiê...</div>;
  if (error || !customer) return <EmptyState title="Dossiê indisponível" description={error || 'Cliente não encontrado.'} />;

  const indicators = customer.indicators;
  const tabs: Array<{ id: DossierTab; label: string }> = [
    { id: DOSSIER_TAB.OVERVIEW, label: 'Visão geral' },
    { id: DOSSIER_TAB.OPTICAL, label: 'Perfil óptico' },
    { id: DOSSIER_TAB.PRESCRIPTIONS, label: 'Receitas' },
    { id: DOSSIER_TAB.ORDERS, label: 'Compras e OS' },
    { id: DOSSIER_TAB.OCCURRENCES, label: 'Ocorrências' },
  ];

  return (
    <div className="space-y-6">
      <button type="button" onClick={() => navigate('/crm')} className="inline-flex items-center gap-2 text-sm font-semibold text-textSecondary hover:text-brandPrimary"><ArrowLeft size={16} /> Voltar para clientes</button>
      <PageHeader
        eyebrow="Dossiê do cliente"
        title={customer.name}
        description={`${customer.phone} · ${customer.email || 'E-mail não informado'}`}
        actions={
          <>
            <a href={formatPhoneLink(customer.phone)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-textSecondary hover:border-brandPrimary/40 hover:text-brandPrimary"><MessageCircle size={17} /> WhatsApp</a>
            <button type="button" onClick={() => navigate('/crm/new')} className="inline-flex items-center gap-2 rounded-full bg-brandPrimary px-4 py-2.5 text-sm font-semibold text-white"><Plus size={17} /> Novo cliente</button>
          </>
        }
      />

      <SurfaceCard className="overflow-hidden p-0">
        <div className="grid gap-5 bg-gradient-to-br from-brandPrimary/10 via-surface to-surface-alt p-5 sm:grid-cols-[auto_1fr_auto] sm:p-7">
          <div className="grid h-16 w-16 place-items-center rounded-3xl bg-brandPrimary text-2xl font-bold text-white">{customer.name.slice(0, 2).toUpperCase()}</div>
          <div>
            <div className="flex flex-wrap items-center gap-2">{customer.tags.map((tag) => <span key={tag} className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-brandPrimary shadow-sm">{tag}</span>)}</div>
            <p className="mt-3 flex items-start gap-2 text-sm text-textSecondary"><MapPin size={16} className="mt-0.5 shrink-0 text-brandPrimary" /> {address}</p>
            <p className="mt-2 text-sm text-textSecondary">{customer.age ? `${customer.age} anos` : 'Idade não informada'} · CPF {customer.cpf || 'não informado'}</p>
          </div>
          <button type="button" onClick={() => navigate('/crm')} className="inline-flex h-fit items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold text-textSecondary"><Pencil size={15} /> Editar na lista</button>
        </div>
      </SurfaceCard>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SurfaceCard className="p-5"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-textMuted">Última compra</p><p className="mt-3 font-display text-xl font-semibold text-textPrimary">{indicators?.lastPurchase ? currency.format(indicators.lastPurchase.value) : 'Sem compras'}</p><p className="mt-1 text-xs text-textSecondary">{indicators?.lastPurchase?.product || 'Histórico comercial vazio'}</p></SurfaceCard>
        <SurfaceCard className="p-5"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-textMuted">Última receita</p><p className="mt-3 font-display text-xl font-semibold text-textPrimary">{formatDate(indicators?.lastPrescription?.date)}</p><p className="mt-1 text-xs text-textSecondary">{indicators?.lastPrescription?.doctor || 'Nenhum profissional'}</p></SurfaceCard>
        <SurfaceCard className="p-5"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-textMuted">Grau atual</p><p className="mt-3 font-display text-xl font-semibold text-textPrimary">{indicators?.currentGrade ? `OD ${indicators.currentGrade.odSpherical}` : 'Não informado'}</p><p className="mt-1 text-xs text-textSecondary">{indicators?.currentGrade ? `OE ${indicators.currentGrade.oeSpherical}` : 'Adicione uma receita válida'}</p></SurfaceCard>
        <SurfaceCard className="p-5"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-textMuted">Próximo retorno</p><p className="mt-3 font-display text-xl font-semibold text-textPrimary">{formatDate(indicators?.nextReturn?.date)}</p><p className="mt-1 text-xs text-textSecondary">{indicators?.nextReturn?.title || 'Nenhum retorno agendado'}</p></SurfaceCard>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border/70 bg-surface p-2">
        <div className="flex min-w-max gap-1">
          {tabs.map((item) => <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${tab === item.id ? 'bg-brandPrimary text-white' : 'text-textSecondary hover:bg-surface-alt'}`}>{item.label}</button>)}
        </div>
      </div>

      {tab === DOSSIER_TAB.OVERVIEW ? <SurfaceCard className="p-5 sm:p-7"><div className="mb-5"><h2 className="font-display text-2xl font-semibold text-textPrimary">Linha do tempo</h2><p className="mt-1 text-sm text-textSecondary">Tudo que aconteceu com este cliente, em ordem cronológica.</p></div><Timeline events={customer.timeline?.items || customer.timelineEvents || []} /></SurfaceCard> : null}

      {tab === DOSSIER_TAB.OPTICAL ? <div className="grid gap-5 lg:grid-cols-2"><SurfaceCard className="p-5 sm:p-7"><div className="flex items-center gap-3"><Eye className="text-brandPrimary" /><h2 className="font-display text-xl font-semibold text-textPrimary">Preferências ópticas</h2></div><dl className="mt-6 space-y-4 text-sm">{[['Lente atual', customer.opticalProfile?.currentLens], ['Lente preferida', customer.opticalProfile?.preferredLens], ['Uso principal', customer.opticalProfile?.primaryUse], ['Sensibilidade', customer.opticalProfile?.sensitivity], ['Adaptação', customer.opticalProfile?.adaptation]].map(([label, value]) => <div key={label as string} className="flex justify-between gap-4 border-b border-border/60 pb-3"><dt className="text-textMuted">{label}</dt><dd className="font-semibold text-textPrimary">{value || 'Não informado'}</dd></div>)}</dl></SurfaceCard><SurfaceCard className="p-5 sm:p-7"><div className="flex items-center gap-3"><Ruler className="text-brandPrimary" /><h2 className="font-display text-xl font-semibold text-textPrimary">Medições</h2></div><div className="mt-5 space-y-3">{customer.measurements?.length ? customer.measurements.map((measurement) => <div key={measurement.id} className="rounded-2xl border border-border/70 p-4 text-sm"><div className="flex justify-between"><strong>{measurement.reference === 'NEAR' ? 'Perto' : 'Longe'}</strong><span className="text-textMuted">{formatDate(measurement.date)}</span></div><p className="mt-2 text-textSecondary">DP {measurement.dp ?? '—'} · DNP OD {measurement.dnpOd ?? '—'} · OE {measurement.dnpOe ?? '—'}</p></div>) : <EmptyState title="Sem medições" description="Adicione DP, DNP e alturas quando disponíveis." />}</div></SurfaceCard></div> : null}

      {tab === DOSSIER_TAB.PRESCRIPTIONS ? <SurfaceCard className="p-5 sm:p-7"><h2 className="font-display text-2xl font-semibold text-textPrimary">Receitas</h2><div className="mt-5 space-y-3">{customer.prescriptions.length ? customer.prescriptions.map((prescription) => <div key={prescription.id || prescription.date} className="grid gap-4 rounded-2xl border border-border/70 p-4 sm:grid-cols-[1fr_auto]"><div><strong className="text-textPrimary">{prescription.doctor}</strong><p className="mt-1 text-sm text-textSecondary">OD {prescription.odSpherical} / {prescription.odCylindrical} · OE {prescription.oeSpherical} / {prescription.oeCylindrical}</p></div><span className="text-xs text-textMuted">{formatDate(prescription.date)}</span></div>) : <EmptyState title="Nenhuma receita" description="O histórico de receitas aparecerá aqui." />}</div></SurfaceCard> : null}

      {tab === DOSSIER_TAB.ORDERS ? <SurfaceCard className="p-5 sm:p-7"><h2 className="font-display text-2xl font-semibold text-textPrimary">Compras e ordens de serviço</h2><div className="mt-5 space-y-3">{customer.orders.length ? customer.orders.map((order) => <div key={order.id || order.osNumber} className="flex flex-col justify-between gap-3 rounded-2xl border border-border/70 p-4 sm:flex-row sm:items-center"><div><strong className="text-textPrimary">OS {order.osNumber}</strong><p className="text-sm text-textSecondary">{order.product}</p></div><div className="text-left sm:text-right"><strong className="text-textPrimary">{currency.format(order.value)}</strong><p className="text-xs text-textMuted">{translateSystemValue(order.status)}</p></div></div>) : <EmptyState title="Sem compras" description="Pedidos e OS aparecerão nesta aba." />}</div></SurfaceCard> : null}

      {tab === DOSSIER_TAB.OCCURRENCES ? <SurfaceCard className="p-5 sm:p-7"><h2 className="font-display text-2xl font-semibold text-textPrimary">Ocorrências e retornos</h2><div className="mt-5 space-y-3">{customer.occurrences?.length ? customer.occurrences.map((occurrence) => <div key={occurrence.id} className="rounded-2xl border border-border/70 p-4"><div className="flex justify-between gap-4"><strong className="text-textPrimary">{occurrence.title}</strong><span className="text-xs text-textMuted">{formatDate(occurrence.date)}</span></div><p className="mt-2 text-sm text-textSecondary">{occurrence.description}</p></div>) : <EmptyState title="Sem ocorrências" description="Adaptações, observações e retornos realizados aparecerão aqui." />}</div></SurfaceCard> : null}
    </div>
  );
}

