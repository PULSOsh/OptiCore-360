import { CalendarDays, CheckSquare, ChevronRight, CircleDollarSign, LoaderCircle, Plus, Target, Megaphone, Tag } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { useAuth } from '../auth/AuthProvider';
import { EmptyState, MetricCard, SurfaceCard } from '../components/PageChrome';
import { AdminDashboard } from '../dashboard/AdminDashboard';
import { ACTIVE_USER, resolveActiveUser } from '../dashboard/activeUser';
import { selectNextAppointment, selectOpenTasks } from '../dashboard/dashboard.utils';
import { APPOINTMENT_TYPE, type ScheduleAppointment, type ScheduleConsultant } from '../calendar/schedule.constants';
import { getConsultantDashboard, type ConsultantDashboard } from '../services/dashboardApi';
import { listAppointments } from '../services/scheduleApi';

const USER_ROLE = { CONSULTANT: 'CONSULTANT' } as const;
type UserRole = (typeof USER_ROLE)[keyof typeof USER_ROLE];

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const longDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: 'America/Fortaleza' });
const shortTime = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Fortaleza' });

interface RoutineRange { from: string; to: string; }

function fortalezaTodayRange(now: Date = new Date()): RoutineRange {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? '';
  const start = `${part('year')}-${part('month')}-${part('day')}`;
  const startDate = new Date(`${start}T00:00:00-03:00`);
  const nextDate = new Date(startDate.getTime() + 86_400_000);
  return { from: startDate.toISOString(), to: nextDate.toISOString() };
}

function fortalezaRoutineRange(now: Date = new Date()): RoutineRange {
  const today = fortalezaTodayRange(now);
  const thirtyDaysAhead = new Date(Date.parse(today.to) + (29 * 86_400_000));
  return { from: today.from, to: thirtyDaysAhead.toISOString() };
}

function selectTodaysTasks(appointments: ScheduleAppointment[], now: Date = new Date()): ScheduleAppointment[] {
  const { from, to } = fortalezaTodayRange(now);
  const todayStart = Date.parse(from);
  const tomorrowStart = Date.parse(to);
  return appointments.filter((appointment) => {
    const startsAt = Date.parse(appointment.date);
    return appointment.type === APPOINTMENT_TYPE.TASK
      && !Number.isNaN(startsAt)
      && startsAt >= todayStart
      && startsAt < tomorrowStart;
  });
}

function firstName(name: string): string { return name.trim().split(/\s+/)[0] || ACTIVE_USER.name; }
function formatCents(value: number): string { return money.format(value / 100); }
function isConsultant(role: string): role is UserRole { return role === USER_ROLE.CONSULTANT; }

function SectionFailure({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="rounded-2xl border border-danger/20 bg-danger/5 p-4 text-sm text-textSecondary"><p>{message}</p><button type="button" onClick={onRetry} className="mt-3 min-h-11 rounded-full border border-danger/30 px-4 font-semibold text-danger hover:bg-danger/10">Tentar novamente</button></div>;
}

function RoutineList({ appointments }: { appointments: ScheduleAppointment[] }) {
  const nextAppointment = selectNextAppointment(appointments);
  const tasks = selectOpenTasks(selectTodaysTasks(appointments));
  return <div className="grid gap-4 xl:grid-cols-2">
    <SurfaceCard className="p-5">
      <div className="flex items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.22em] text-textMuted">Próxima agenda</p><h2 className="mt-1 font-display text-xl font-semibold text-textPrimary">Seu próximo compromisso</h2></div><CalendarDays className="text-brandPrimary" size={21} /></div>
      {nextAppointment ? <div className="mt-5 rounded-2xl bg-brandPrimary-soft/60 p-4"><p className="font-semibold text-textPrimary">{nextAppointment.title}</p><p className="mt-1 text-sm text-textSecondary">{shortTime.format(new Date(nextAppointment.date))} · {nextAppointment.customer.name}</p></div> : <p className="mt-5 text-sm text-textSecondary">Nenhum compromisso futuro nos próximos 30 dias.</p>}
      <Link to="/calendar" className="mt-5 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brandPrimary">Ver agenda <ChevronRight size={16} /></Link>
    </SurfaceCard>
    <SurfaceCard className="p-5">
      <div className="flex items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.22em] text-textMuted">Tarefas de hoje</p><h2 className="mt-1 font-display text-xl font-semibold text-textPrimary">Prioridades da rotina</h2></div><CheckSquare className="text-brandPrimary" size={21} /></div>
      {tasks.length ? <ul className="mt-5 space-y-2">{tasks.map((task) => <li key={task.id} className="rounded-2xl bg-surface-alt/70 px-4 py-3 text-sm font-medium text-textPrimary">{task.title}</li>)}</ul> : <p className="mt-5 text-sm text-textSecondary">Nenhuma tarefa aberta para hoje.</p>}
      <Link to="/calendar?type=TASK" className="mt-5 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brandPrimary">Ver todas <ChevronRight size={16} /></Link>
    </SurfaceCard>
  </div>;
}

function CampaignBanners({ campaigns }: { campaigns: { name: string; multiplier: number; description: string; targetCategory?: string | null; targetBrand?: string | null; }[] }) {
  if (!campaigns || campaigns.length === 0) return null;
  
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-6">
      {campaigns.map((c, i) => {
        const isPower = c.multiplier >= 2;
        return (
          <div key={i} className={`relative overflow-hidden rounded-2xl p-5 border shadow-lg transition-transform hover:-translate-y-1 ${isPower ? 'bg-gradient-to-br from-amber-500/90 to-amber-600/90 border-amber-400 text-white shadow-amber-500/20' : 'bg-gradient-to-br from-brandPrimary/90 to-[#0c7c7c]/90 border-brandPrimary/50 text-white shadow-brandPrimary/20'}`}>
            <div className="absolute -right-6 -top-6 opacity-10 pointer-events-none">
              <Megaphone size={120} />
            </div>
            
            <div className="relative z-10 flex flex-col h-full">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className={`p-1.5 rounded-lg ${isPower ? 'bg-white/20 text-white' : 'bg-white/20 text-white'}`}>
                    <Megaphone size={18} />
                  </div>
                  <h3 className="font-display font-bold text-lg leading-tight line-clamp-1">{c.name}</h3>
                </div>
              </div>
              
              <div className="mt-auto pt-2">
                <div className="flex items-center gap-2 mb-2">
                  <span className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-xs font-black shadow-sm ${isPower ? 'bg-white text-amber-600' : 'bg-white text-brandPrimary'}`}>
                    <span className="opacity-70 font-normal">x</span>{c.multiplier} Comissão
                  </span>
                </div>
                
                {(c.targetCategory || c.targetBrand) ? (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {c.targetCategory && <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/20 text-[10px] font-medium text-white/90 backdrop-blur-sm"><Tag size={10} /> {c.targetCategory}</span>}
                    {c.targetBrand && <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/20 text-[10px] font-medium text-white/90 backdrop-blur-sm"><Tag size={10} /> {c.targetBrand}</span>}
                  </div>
                ) : (
                  <p className="text-[10px] text-white/80 font-medium uppercase tracking-wider mt-2">Válido para todo catálogo</p>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Dashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<ScheduleConsultant | null | undefined>(undefined);
  const [commercial, setCommercial] = useState<ConsultantDashboard | null>(null);
  const [commercialError, setCommercialError] = useState(false);
  const [commercialLoading, setCommercialLoading] = useState(false);
  const [appointments, setAppointments] = useState<ScheduleAppointment[] | null>(null);
  const [routineError, setRoutineError] = useState(false);
  const [routineLoading, setRoutineLoading] = useState(false);

  const isManagement = user?.role === 'ADMIN' || user?.role === 'MARKETING';

  const loadCommercial = useCallback(async (consultantId: string) => {
    setCommercial(null); setCommercialLoading(true); setCommercialError(false);
    try { setCommercial(await getConsultantDashboard(consultantId)); } catch { setCommercial(null); setCommercialError(true); } finally { setCommercialLoading(false); }
  }, []);
  const loadRoutine = useCallback(async (consultantId: string) => {
    setAppointments(null); setRoutineLoading(true); setRoutineError(false);
    try { setAppointments(await listAppointments({ consultantId, ...fortalezaRoutineRange() })); } catch { setAppointments(null); setRoutineError(true); } finally { setRoutineLoading(false); }
  }, []);
  const loadProfile = useCallback(async () => {
    if (isManagement) {
      setProfile(null); // Management doesn't have a schedule profile
      return;
    }
    setProfile(undefined);
    try {
      const activeProfile = await resolveActiveUser(user?.name ?? '');
      setProfile(activeProfile);
      if (activeProfile) { void loadRoutine(activeProfile.id); if (isConsultant(activeProfile.role)) void loadCommercial(activeProfile.id); }
    } catch { setProfile(null); }
  }, [loadCommercial, loadRoutine, isManagement, user?.name]);

  useEffect(() => { void loadProfile(); }, [loadProfile]);

  if (!isManagement && profile === undefined) return <SurfaceCard className="p-8" aria-busy="true"><LoaderCircle className="animate-spin text-brandPrimary" /><p className="mt-3 text-sm text-textSecondary">Preparando seu painel...</p></SurfaceCard>;
  if (!isManagement && profile === null) return <EmptyState title="Perfil indisponível" description={`Não encontramos o perfil associado ao nome '${user?.name}'. Tente novamente antes de carregar dados personalizados.`} action={<button type="button" onClick={() => void loadProfile()} className="min-h-11 rounded-full bg-brandPrimary px-5 text-sm font-semibold text-white">Tentar novamente</button>} />;

  const sellingProfile = !isManagement && profile ? isConsultant(profile.role) : false;
  return <div className="space-y-5 pb-10 sm:space-y-6">
    <section className="rounded-[2rem] border border-border/70 bg-surface/90 p-5 shadow-[0_24px_70px_-45px_rgba(0,59,59,0.45)] md:p-7"><p className="text-xs font-semibold uppercase tracking-[0.25em] text-textMuted">{longDate.format(new Date())}</p><div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><h1 className="font-display text-3xl font-semibold tracking-tight text-textPrimary sm:text-4xl">Olá, {firstName(user?.name ?? 'Usuário')}</h1><p className="mt-2 max-w-xl text-sm text-textSecondary">Aqui está a leitura essencial para conduzir seu dia.</p></div><Link to="/sales/new" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-brandPrimary px-5 text-sm font-semibold text-white shadow-sm hover:bg-brandPrimary-hover"><Plus size={17} />Nova venda</Link></div></section>

    {sellingProfile ? <>
      {commercialLoading ? <SurfaceCard className="h-56 animate-pulse bg-brandPrimary/10" aria-label="Carregando resumo comercial"><span className="sr-only">Carregando resumo comercial</span></SurfaceCard> : null}
      {commercialError ? <SurfaceCard className="p-5"><SectionFailure message="Não foi possível carregar seu resumo comercial." onRetry={() => void loadCommercial(profile?.id ?? '')} /></SurfaceCard> : null}
      {commercial ? <><CampaignBanners campaigns={commercial.campaigns || []} /><SurfaceCard className="overflow-hidden border-brandPrimary/30 bg-[linear-gradient(135deg,#003b3b,#0c7c7c)] p-5 text-white md:p-7"><div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.25em] text-white/70">Faturamento do Mês x Meta</p><h2 className="mt-2 font-display text-3xl font-semibold">{commercial.goal ? formatCents(commercial.sales.monthlyCents) : 'Meta não definida'}</h2><p className="mt-2 text-sm text-white/75">{commercial.goal ? `de ${formatCents(commercial.goal.monthlyTargetCents)} planejados` : 'Defina uma meta para acompanhar seu avanço.'}</p></div><div className="min-w-36"><div className="flex justify-between text-xs font-semibold"><span>Progresso</span><span>{commercial.goal?.progressPercent ?? 0}%</span></div><div className="mt-2 h-3 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-brandSecondary" style={{ width: `${Math.min(100, Math.max(0, commercial.goal?.progressPercent ?? 0))}%` }} /></div></div></div></SurfaceCard><div className="grid gap-4 sm:grid-cols-4"><MetricCard label="Novos clientes" value={(commercial.sales.newCustomersCount ?? 0).toString()} detail={`Meta: ${commercial.sales.newCustomersTarget ?? 10}`} tone="primary" /><MetricCard label="Vendas de hoje" value={formatCents(commercial.sales.todayCents)} detail="Confirmadas hoje" tone="neutral" /><MetricCard label="Ticket médio" value={formatCents(commercial.sales.ticketAverageCents)} detail={`${commercial.sales.eligibleOrderCount} venda(s) no mês`} tone="neutral" /><MetricCard label="Comissão estimada" value={formatCents(commercial.sales.commissionCents)} detail="Sobre vendas" tone="success" /></div></> : null}
    </> : <AdminDashboard />}

    {routineLoading ? <SurfaceCard className="h-64 animate-pulse" aria-label="Carregando rotina"><span className="sr-only">Carregando rotina</span></SurfaceCard> : null}
    {routineError ? <SurfaceCard className="p-5"><SectionFailure message="Não foi possível carregar sua rotina." onRetry={() => void loadRoutine(profile?.id ?? '')} /></SurfaceCard> : null}
    {appointments ? <RoutineList appointments={appointments} /> : null}
    <SurfaceCard className="grid gap-3 p-4 sm:grid-cols-3"><Link to="/sales/new" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-brandPrimary hover:bg-brandPrimary-soft"><CircleDollarSign size={18} />Nova venda</Link><Link to="/calendar" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-brandPrimary hover:bg-brandPrimary-soft"><CalendarDays size={18} />Ver agenda</Link><Link to="/calendar?type=TASK" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-brandPrimary hover:bg-brandPrimary-soft"><Target size={18} />Ver tarefas</Link></SurfaceCard>
  </div>;
}
