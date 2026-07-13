import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Filter,
  ListFilter,
  Plus,
  RefreshCw,
  Search,
  Stethoscope,


} from 'lucide-react';

import { FloatingNotice } from '../components/FloatingNotice';
import { EmptyState, MetricCard, PageHeader, SurfaceCard } from '../components/PageChrome';
import { AppointmentForm } from '../calendar/AppointmentForm';
import {
  APPOINTMENT_ORIGIN,
  APPOINTMENT_STATUS,
  appointmentLabel,
  ORIGIN_LABELS,
  STATUS_LABELS,
  TYPE_COLORS,
  TYPE_LABELS,
  type AppointmentStatus,
  type ScheduleAppointment,
  type ScheduleConsultant,
  type ScheduleLocation,
  type ScheduleProfessional,
} from '../calendar/schedule.constants';
import {
  listAppointments,
  listConsultants,
  listLocations,
  listProfessionals,
  listScheduleCustomers,
  updateAppointmentStatus,
} from '../services/scheduleApi';
import type { Customer } from '../types';

const monthNames = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];
const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function dateKey(value: Date | string) {
  const date = typeof value === 'string' ? new Date(value) : value;
  return date.toLocaleDateString('en-CA');
}

function startOfWeek(value: Date) {
  const date = new Date(value);
  date.setDate(date.getDate() - date.getDay());
  date.setHours(0, 0, 0, 0);
  return date;
}

function addDays(value: Date, days: number) {
  const date = new Date(value);
  date.setDate(date.getDate() + days);
  return date;
}

function timeLabel(value: string) {
  return new Date(value).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function dateLabel(value: Date | string) {
  const date = typeof value === 'string' ? new Date(value) : value;
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

function nextStatus(
  status: string,
  origin: string,
): AppointmentStatus | null {
  if (status === APPOINTMENT_STATUS.REQUESTED) {
    return origin === APPOINTMENT_ORIGIN.INTERNAL
      ? APPOINTMENT_STATUS.CONFIRMED
      : APPOINTMENT_STATUS.AWAITING_CONFIRMATION;
  }
  if (status === APPOINTMENT_STATUS.AWAITING_CONFIRMATION) return APPOINTMENT_STATUS.CONFIRMED;
  if (status === APPOINTMENT_STATUS.CONFIRMED) return APPOINTMENT_STATUS.REALIZED;
  if (status === APPOINTMENT_STATUS.REALIZED) {
    return origin === APPOINTMENT_ORIGIN.INTERNAL
      ? APPOINTMENT_STATUS.COMPLETED
      : APPOINTMENT_STATUS.PRESCRIPTION_PENDING;
  }
  if (status === APPOINTMENT_STATUS.PRESCRIPTION_PENDING) return APPOINTMENT_STATUS.COMPLETED;
  return null;
}

export function Calendar() {
  const [searchParams] = useSearchParams();
  const [appointments, setAppointments] = useState<ScheduleAppointment[]>([]);
  const [professionals, setProfessionals] = useState<ScheduleProfessional[]>([]);
  const [locations, setLocations] = useState<ScheduleLocation[]>([]);
  const [consultants, setConsultants] = useState<ScheduleConsultant[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [cursor, setCursor] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));
  const [view, setView] = useState<'day' | 'week' | 'month'>(() =>
    window.innerWidth < 640 ? 'day' : 'week',
  );
  const [search, setSearch] = useState('');
  const [professionalFilter, setProfessionalFilter] = useState('');
  const [originFilter, setOriginFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState(() => searchParams.get('type') === 'TASK' ? 'TASK' : '');
  const [filtersOpen, setFiltersOpen] = useState(() => window.innerWidth >= 640);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  const range = useMemo(() => {
    const start = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const end = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 23, 59, 59);
    return { start, end };
  }, [cursor]);

  async function load() {
    setLoading(true);
    try {
      const [appointmentData, professionalData, locationData, customerData, consultantData] = await Promise.all([
        listAppointments({
          from: range.start.toISOString(),
          to: range.end.toISOString(),
        }),
        listProfessionals(),
        listLocations(),
        listScheduleCustomers(),
        listConsultants(),
      ]);
      setAppointments(appointmentData);
      setProfessionals(professionalData);
      setLocations(locationData);
      setCustomers(customerData);
      setConsultants(consultantData);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível carregar a agenda.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [range.start.getTime(), range.end.getTime()]);

  useEffect(() => {
    setTypeFilter(searchParams.get('type') === 'TASK' ? 'TASK' : '');
  }, [searchParams]);

  const filteredAppointments = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return appointments.filter((appointment) => {
      const matchesSearch =
        !needle ||
        [
          appointment.customer.name,
          appointment.customer.phone,
          appointment.title,
          appointment.professional?.name,
          appointment.professional?.clinicName,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(needle);
      return (
        matchesSearch &&
        (!professionalFilter || appointment.professionalId === professionalFilter) &&
        (!originFilter || appointment.origin === originFilter) &&
        (!statusFilter || appointment.status === statusFilter) &&
        (!typeFilter || appointment.type === typeFilter)
      );
    });
  }, [appointments, originFilter, professionalFilter, search, statusFilter, typeFilter]);

  const selectedAppointments = filteredAppointments
    .filter((appointment) => dateKey(appointment.date) === selectedDate)
    .sort((left, right) => left.date.localeCompare(right.date));

  const metrics = useMemo(() => {
    const today = dateKey(new Date());
    return {
      today: appointments.filter((appointment) => dateKey(appointment.date) === today).length,
      pending: appointments.filter(
        (appointment) =>
          appointment.status === APPOINTMENT_STATUS.REQUESTED ||
          appointment.status === APPOINTMENT_STATUS.AWAITING_CONFIRMATION,
      ).length,
      noShow: appointments.filter((appointment) => appointment.status === APPOINTMENT_STATUS.NO_SHOW)
        .length,
      returns: appointments.filter((appointment) => appointment.type === 'RETURN').length,
    };
  }, [appointments]);

  const monthCells = useMemo(() => {
    const totalDays = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const firstDay = new Date(cursor.getFullYear(), cursor.getMonth(), 1).getDay();
    return Array.from({ length: firstDay + totalDays }, (_, index) => {
      const day = index - firstDay + 1;
      return day > 0 ? new Date(cursor.getFullYear(), cursor.getMonth(), day) : null;
    });
  }, [cursor]);

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(cursor), index)),
    [cursor],
  );

  function moveCursor(direction: number) {
    const next = new Date(cursor);
    if (view === 'month') next.setMonth(next.getMonth() + direction);
    else if (view === 'week') next.setDate(next.getDate() + direction * 7);
    else next.setDate(next.getDate() + direction);
    setCursor(next);
    setSelectedDate(dateKey(next));
  }

  async function advanceStatus(appointment: ScheduleAppointment, status: AppointmentStatus) {
    try {
      const updated = await updateAppointmentStatus(
        appointment.id,
        status,
        undefined,
        appointment.origin === APPOINTMENT_ORIGIN.EXTERNAL && status === APPOINTMENT_STATUS.COMPLETED,
      );
      setAppointments((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível atualizar a situação.');
    }
  }

  function monthView() {
    return (
      <div className="grid grid-cols-7 gap-1.5 md:gap-2">
        {dayNames.map((day) => (
          <div
            key={day}
            className="px-1 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.24em] text-textMuted"
          >
            {day}
          </div>
        ))}
        {monthCells.map((day, index) => {
          if (!day) return <div key={'empty-' + index} className="min-h-[5rem] md:min-h-[7rem]" />;
          const key = dateKey(day);
          const entries = filteredAppointments.filter((appointment) => dateKey(appointment.date) === key);
          const active = key === selectedDate;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setSelectedDate(key);
                setView('day');
              }}
              className={
                'min-h-[5rem] rounded-[1.25rem] border p-2 text-left transition md:min-h-[7rem] ' +
                (active
                  ? 'border-brandPrimary bg-brandPrimary-soft'
                  : 'border-border/70 bg-surface hover:border-brandPrimary/30')
              }
            >
              <div className="flex items-start justify-between">
                <span className="text-sm font-bold text-textPrimary">{day.getDate()}</span>
                {key === dateKey(new Date()) ? (
                  <span className="rounded-full bg-brandPrimary px-2 py-0.5 text-[9px] font-semibold text-white">
                    Hoje
                  </span>
                ) : null}
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {entries.slice(0, 4).map((appointment) => (
                  <span
                    key={appointment.id}
                    title={appointment.title}
                    className={
                      'h-2.5 w-2.5 rounded-full ' +
                      (TYPE_COLORS[appointment.type as keyof typeof TYPE_COLORS] || 'bg-slate-500')
                    }
                  />
                ))}
                {entries.length > 4 ? (
                  <span className="text-[10px] font-semibold text-textMuted">+{entries.length - 4}</span>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
    );
  }

  function weekView() {
    return (
      <div className="overflow-x-auto">
        <div className="grid min-w-[52rem] grid-cols-7 gap-3">
          {weekDays.map((day) => {
            const key = dateKey(day);
            const entries = filteredAppointments.filter((appointment) => dateKey(appointment.date) === key);
            return (
              <div key={key} className="min-h-[28rem] rounded-[1.5rem] border border-border bg-background p-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate(key);
                    setView('day');
                  }}
                  className="w-full text-left"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-textMuted">
                    {dayNames[day.getDay()]}
                  </p>
                  <p className="mt-1 font-display text-2xl font-semibold text-textPrimary">
                    {day.getDate()}
                  </p>
                </button>
                <div className="mt-4 space-y-2">
                  {entries.map((appointment) => (
                    <AppointmentChip
                      key={appointment.id}
                      appointment={appointment}
                      onClick={() => setSelectedDate(key)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  function dayView() {
    return (
      <div className="space-y-3">
        {selectedAppointments.length ? (
          selectedAppointments.map((appointment) => (
            <AppointmentCard
              key={appointment.id}
              appointment={appointment}
              onAdvance={advanceStatus}
            />
          ))
        ) : (
          <EmptyState
            title="Dia livre"
            description="Nenhum compromisso com os filtros atuais. Crie uma consulta, retorno ou lembrete."
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-4">
      <FloatingNotice message={message} onClose={() => setMessage('')} />
      <PageHeader
        eyebrow="Centro operacional"
        title="Agenda inteligente"
        description="Controle consultas internas e externas, confirmações, retornos, entregas e próximos passos do cliente."
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                setCursor(new Date());
                setSelectedDate(dateKey(new Date()));
              }}
              className="rounded-full border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-textPrimary"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="inline-flex items-center gap-2 rounded-full bg-brandPrimary px-4 py-2.5 text-sm font-semibold text-white"
            >
              <Plus size={16} /> Novo compromisso
            </button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Agenda de hoje" value={String(metrics.today)} detail="Consultas e ações programadas." tone="primary" />
        <MetricCard label="Confirmações pendentes" value={String(metrics.pending)} detail="Clientes que ainda precisam de retorno." tone="warning" />
        <MetricCard label="Faltas" value={String(metrics.noShow)} detail="Compromissos marcados como ausência." tone="neutral" />
        <MetricCard label="Retornos no período" value={String(metrics.returns)} detail="Acompanhamentos programados." tone="success" />
      </div>

      <SurfaceCard className="p-4 md:p-5">
        <div className="grid gap-3 xl:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-textMuted" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar cliente, médico, clínica ou compromisso"
              className="w-full rounded-2xl border border-border bg-background py-3 pl-11 pr-4 text-sm outline-none focus:border-brandPrimary"
            />
          </div>
          <button
            type="button"
            aria-controls="calendar-filters"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((current) => !current)}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-border bg-surface px-4 text-sm font-semibold text-textPrimary sm:hidden"
          >
            <Filter size={16} /> {filtersOpen ? 'Ocultar filtros' : 'Mostrar filtros'}
          </button>
          <div
            id="calendar-filters"
            hidden={!filtersOpen}
            className={(filtersOpen ? 'grid ' : 'hidden ') + 'gap-2 rounded-2xl border border-border bg-background p-2 sm:flex'}
          >
            <div className="hidden items-center gap-2 px-2 text-textMuted sm:flex"><Filter size={15} /></div>
            <select
              aria-label="Profissional"
              value={professionalFilter}
              onChange={(event) => setProfessionalFilter(event.target.value)}
              className="min-h-11 w-full rounded-xl bg-surface px-3 text-sm outline-none sm:w-auto sm:bg-transparent"
            >
              <option value="">Todos os profissionais</option>
              {professionals.map((professional) => (
                <option key={professional.id} value={professional.id}>
                  {professional.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Origem"
              value={originFilter}
              onChange={(event) => setOriginFilter(event.target.value)}
              className="min-h-11 w-full rounded-xl bg-surface px-3 text-sm outline-none sm:w-auto sm:border-l sm:border-border sm:bg-transparent"
            >
              <option value="">Interno e externo</option>
              {Object.entries(ORIGIN_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
            <select
              aria-label="Situação"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="min-h-11 w-full rounded-xl bg-surface px-3 text-sm outline-none sm:w-auto sm:border-l sm:border-border sm:bg-transparent"
            >
              <option value="">Todas as situações</option>
              {Object.entries(STATUS_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
            <select
              aria-label="Tipo de compromisso"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              className="min-h-11 w-full rounded-xl bg-surface px-3 text-sm outline-none sm:w-auto sm:border-l sm:border-border sm:bg-transparent"
            >
              <option value="">Todos os tipos</option>
              {Object.entries(TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-border bg-surface px-4 text-sm font-semibold text-textPrimary"
          >
            <RefreshCw size={16} /> Atualizar
          </button>
        </div>
      </SurfaceCard>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <SurfaceCard className="min-w-0 p-4 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => moveCursor(-1)} className="grid h-10 w-10 place-items-center rounded-xl bg-surface-alt text-textPrimary">
                <ChevronLeft size={18} />
              </button>
              <div className="min-w-[10rem] text-center">
                <p className="font-display text-xl font-semibold text-textPrimary">
                  {view === 'month'
                    ? monthNames[cursor.getMonth()] + ' ' + cursor.getFullYear()
                    : view === 'week'
                      ? dateLabel(weekDays[0] || cursor) + ' a ' + dateLabel(weekDays[6] || cursor)
                      : new Date(selectedDate + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
                </p>
              </div>
              <button type="button" onClick={() => moveCursor(1)} className="grid h-10 w-10 place-items-center rounded-xl bg-surface-alt text-textPrimary">
                <ChevronRight size={18} />
              </button>
            </div>
            <div className="flex rounded-2xl border border-border bg-background p-1">
              {[
                { key: 'day', label: 'Dia', icon: Clock3 },
                { key: 'week', label: 'Semana', icon: ListFilter },
                { key: 'month', label: 'Mês', icon: CalendarDays },
              ].map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setView(key as 'day' | 'week' | 'month')}
                  aria-pressed={view === key}
                  className={
                    'inline-flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ' +
                    (view === key ? 'bg-brandPrimary text-white' : 'text-textMuted')
                  }
                >
                  <Icon size={15} /> {label}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-5">
            {loading ? (
              <div className="grid min-h-80 place-items-center text-sm font-semibold text-textMuted">
                Carregando agenda...
              </div>
            ) : view === 'month' ? monthView() : view === 'week' ? weekView() : dayView()}
          </div>
        </SurfaceCard>

        <div className="space-y-5">
          <SurfaceCard className="p-5">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-textMuted">
                  Agenda selecionada
                </p>
                <h2 className="mt-2 font-display text-2xl font-semibold text-textPrimary">
                  {new Date(selectedDate + 'T12:00:00').toLocaleDateString('pt-BR', {
                    day: '2-digit',
                    month: 'long',
                  })}
                </h2>
              </div>
              <span className="rounded-full bg-brandPrimary-soft px-3 py-1 text-xs font-bold text-brandPrimary">
                {selectedAppointments.length}
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {selectedAppointments.slice(0, 5).map((appointment) => (
                <AppointmentChip key={appointment.id} appointment={appointment} />
              ))}
              {!selectedAppointments.length ? (
                <p className="rounded-2xl bg-background p-4 text-sm text-textSecondary">
                  Nenhum compromisso nesta data.
                </p>
              ) : null}
            </div>
          </SurfaceCard>

          <SurfaceCard className="p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-brandPrimary-soft text-brandPrimary">
                <Stethoscope size={18} />
              </span>
              <div>
                <h3 className="font-semibold text-textPrimary">Regras da agenda</h3>
                <p className="mt-1 text-sm text-textSecondary">
                  Interno bloqueia conflitos. Externo aceita múltiplos clientes no mesmo horário.
                </p>
              </div>
            </div>
          </SurfaceCard>
        </div>
      </div>

      {formOpen ? (
        <AppointmentForm
          customers={customers}
          professionals={professionals}
          locations={locations}
          consultants={consultants}
          initialDate={new Date(selectedDate + 'T09:00:00')}
          onClose={() => setFormOpen(false)}
          onSaved={() => {
            setFormOpen(false);
            void load();
          }}
        />
      ) : null}

      <button
        type="button"
        onClick={() => setFormOpen(true)}
        className="fixed bottom-5 left-4 right-4 z-20 inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-brandPrimary px-4 text-sm font-semibold text-white shadow-lg sm:hidden"
      >
        <Plus size={17} /> Criar novo compromisso
      </button>
    </div>
  );
}

function AppointmentChip({
  appointment,
  onClick,
}: {
  appointment: ScheduleAppointment;
  onClick?: () => void;
}) {
  const color = TYPE_COLORS[appointment.type as keyof typeof TYPE_COLORS] || 'bg-slate-500';
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-start gap-3 rounded-2xl border border-border bg-surface p-3 text-left transition hover:border-brandPrimary/30"
    >
      <span className={'mt-1 h-3 w-3 shrink-0 rounded-full ' + color} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-textPrimary">
          {timeLabel(appointment.date)} · {appointment.customer.name}
        </span>
        <span className="mt-1 block truncate text-xs text-textSecondary">
          {appointment.professional?.name || appointment.title}
        </span>
      </span>
    </button>
  );
}

function AppointmentCard({
  appointment,
  onAdvance,
}: {
  appointment: ScheduleAppointment;
  onAdvance: (appointment: ScheduleAppointment, status: AppointmentStatus) => void;
}) {
  const next = nextStatus(appointment.status, appointment.origin);
  return (
    <article className="rounded-[1.5rem] border border-border bg-background p-4 md:p-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={'h-2.5 w-2.5 rounded-full ' + (TYPE_COLORS[appointment.type as keyof typeof TYPE_COLORS] || 'bg-slate-500')} />
            <span className="font-display text-xl font-semibold text-textPrimary">
              {timeLabel(appointment.date)} · {appointment.customer.name}
            </span>
          </div>
          <p className="mt-2 text-sm text-textSecondary">
            {appointmentLabel(appointment.type, TYPE_LABELS)} · {appointment.professional?.name || 'Profissional não informado'}
          </p>
          {appointment.type === 'TASK' ? (
            <span className="mt-3 inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              Tarefa operacional
            </span>
          ) : null}
          {appointment.requiresConsultantReassignment ? (
            <p className="mt-3 rounded-xl bg-warning/10 px-3 py-2 text-sm font-semibold text-warning">
              Responsável desativado: reatribua este compromisso.
            </p>
          ) : null}
          <p className="mt-1 text-sm text-textSecondary">
            {appointment.origin === APPOINTMENT_ORIGIN.EXTERNAL
              ? (appointment.professional?.clinicName || 'Clínica externa')
              : (appointment.location?.name || 'Sem sala específica')}
          </p>
          {appointment.notes ? <p className="mt-3 text-sm text-textSecondary">{appointment.notes}</p> : null}
        </div>
        <div className="flex shrink-0 flex-wrap items-start gap-2">
          <span className="rounded-full bg-surface-alt px-3 py-2 text-xs font-semibold text-textSecondary">
            {appointmentLabel(appointment.status, STATUS_LABELS)}
          </span>
          {next ? (
            <button
              type="button"
              onClick={() => onAdvance(appointment, next)}
              className="rounded-full bg-brandPrimary px-3 py-2 text-xs font-semibold text-white"
            >
              Avançar
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
