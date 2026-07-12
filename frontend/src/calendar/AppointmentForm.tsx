import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  MapPin,
  Stethoscope,
  UserRound,
  X,
} from 'lucide-react';

import { FloatingNotice } from '../components/FloatingNotice';
import { createAppointment } from '../services/scheduleApi';
import type { Customer } from '../types';
import {
  APPOINTMENT_ORIGIN,
  APPOINTMENT_STATUS,
  APPOINTMENT_TYPE,
  ORIGIN_LABELS,
  TYPE_LABELS,
  type AppointmentOrigin,
  type AppointmentType,
  type ScheduleConsultant,
  type ScheduleLocation,
  type ScheduleProfessional,
  toLocalDateTimeInput,
} from './schedule.constants';

interface AppointmentFormProps {
  customers: Customer[];
  professionals: ScheduleProfessional[];
  locations: ScheduleLocation[];
  consultants: ScheduleConsultant[];
  initialDate: Date;
  onClose: () => void;
  onSaved: () => void;
}

const inputClass =
  'mt-2 w-full rounded-2xl border border-border/80 bg-background px-4 py-3 text-sm outline-none transition focus:border-brandPrimary focus:ring-4 focus:ring-brandPrimary/10';
const labelClass = 'text-xs font-semibold uppercase tracking-[0.2em] text-textSecondary';

export function AppointmentForm({
  customers,
  professionals,
  locations,
  consultants,
  initialDate,
  onClose,
  onSaved,
}: AppointmentFormProps) {
  const [step, setStep] = useState(0);
  const [customerId, setCustomerId] = useState('');
  const [type, setType] = useState<AppointmentType>(APPOINTMENT_TYPE.INTERNAL_CONSULTATION);
  const [origin, setOrigin] = useState<AppointmentOrigin>(APPOINTMENT_ORIGIN.INTERNAL);
  const [professionalId, setProfessionalId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [date, setDate] = useState(() => toLocalDateTimeInput(initialDate));
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [consultantId, setConsultantId] = useState('');
  const [notes, setNotes] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState(1440);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const availableProfessionals = useMemo(
    () => professionals.filter((professional) => professional.origin === origin),
    [origin, professionals],
  );
  const selectedProfessional = professionals.find(
    (professional) => professional.id === professionalId,
  );
  const selectedCustomer = customers.find((customer) => customer.id === customerId);
  const selectedConsultant = consultants.find((consultant) => consultant.id === consultantId);

  function setAppointmentOrigin(nextOrigin: AppointmentOrigin) {
    setOrigin(nextOrigin);
    setProfessionalId('');
    setLocationId('');
    setType(
      nextOrigin === APPOINTMENT_ORIGIN.INTERNAL
        ? APPOINTMENT_TYPE.INTERNAL_CONSULTATION
        : APPOINTMENT_TYPE.EXTERNAL_CONSULTATION,
    );
  }

  function validateStep() {
    if (step === 0 && !customerId) return 'Selecione o cliente.';
    if (step === 1 && !professionalId) return 'Selecione o médico responsável.';
    if (step === 3 && !consultantId) return 'Selecione o consultor responsável.';
    if (step === 2 && (!date || durationMinutes < 10)) {
      return 'Informe data, horário e duração válidos.';
    }
    return '';
  }

  function nextStep() {
    const error = validateStep();
    if (error) {
      setMessage(error);
      return;
    }
    setMessage('');
    setStep((current) => Math.min(4, current + 1));
  }

  async function save() {
    const error = validateStep();
    if (error) {
      setMessage(error);
      return;
    }
    setSaving(true);
    try {
      await createAppointment({
        customerId,
        professionalId,
        locationId: origin === APPOINTMENT_ORIGIN.INTERNAL ? locationId || undefined : undefined,
        title:
          TYPE_LABELS[type] +
          ' · ' +
          (selectedCustomer?.name || 'Cliente'),
        date: new Date(date).toISOString(),
        durationMinutes,
        type,
        origin,
        status:
          origin === APPOINTMENT_ORIGIN.EXTERNAL
            ? APPOINTMENT_STATUS.AWAITING_CONFIRMATION
            : APPOINTMENT_STATUS.CONFIRMED,
        consultantId,
        notes,
        reminderMinutes,
      });
      onSaved();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível salvar o compromisso.');
    } finally {
      setSaving(false);
    }
  }

  const steps = ['Cliente', 'Profissional', 'Horário', 'Detalhes', 'Revisão'];

  return (
    <div className="fixed inset-0 z-[70] flex items-end bg-slate-950/45 p-0 backdrop-blur-sm lg:left-80 lg:items-center lg:justify-center lg:p-6">
      <FloatingNotice message={message} onClose={() => setMessage('')} />
      <section className="max-h-[94dvh] w-full overflow-y-auto rounded-t-[2rem] border border-border bg-surface shadow-2xl md:max-w-3xl md:rounded-[2rem]">
        <div className="sticky top-0 z-10 border-b border-border bg-surface/95 p-5 backdrop-blur-xl md:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.35em] text-textMuted">
                Novo compromisso
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-textPrimary">
                Organize a próxima ação
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar formulário"
              className="grid h-10 w-10 place-items-center rounded-2xl bg-surface-alt text-textSecondary"
            >
              <X size={18} />
            </button>
          </div>
          <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
            {steps.map((item, index) => (
              <button
                key={item}
                type="button"
                onClick={() => setStep(index)}
                className={
                  'flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold ' +
                  (index === step
                    ? 'bg-brandPrimary text-white'
                    : index < step
                      ? 'bg-brandPrimary-soft text-brandPrimary'
                      : 'bg-surface-alt text-textMuted')
                }
              >
                <span>{index + 1}</span> {item}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 md:p-6">
          {step === 0 ? (
            <div>
              <StepTitle
                icon={UserRound}
                title="Cliente e tipo"
                description="Escolha quem será atendido e qual é o compromisso."
              />
              <div className="mt-6 grid gap-5 md:grid-cols-2">
                <label className={labelClass}>
                  Cliente
                  <select
                    value={customerId}
                    onChange={(event) => setCustomerId(event.target.value)}
                    className={inputClass}
                  >
                    <option value="">Selecione o cliente</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.name} · {customer.phone}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={labelClass}>
                  Tipo de compromisso
                  <select
                    value={type}
                    onChange={(event) => setType(event.target.value as AppointmentType)}
                    className={inputClass}
                  >
                    {Object.entries(TYPE_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          ) : null}

          {step === 1 ? (
            <div>
              <StepTitle
                icon={Stethoscope}
                title="Origem e profissional"
                description="O médico interno bloqueia a agenda. O externo permite mais de um cliente no mesmo horário."
              />
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {Object.entries(ORIGIN_LABELS).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAppointmentOrigin(key as AppointmentOrigin)}
                    className={
                      'rounded-[1.5rem] border p-4 text-left transition ' +
                      (origin === key
                        ? 'border-brandPrimary bg-brandPrimary-soft'
                        : 'border-border bg-background')
                    }
                  >
                    <span className="font-semibold text-textPrimary">{label}</span>
                    <span className="mt-2 block text-sm text-textSecondary">
                      {key === APPOINTMENT_ORIGIN.INTERNAL
                        ? 'Horários e salas ficam protegidos contra conflito.'
                        : 'Permite vários clientes no mesmo horário da clínica.'}
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-5 grid gap-5 md:grid-cols-2">
                <label className={labelClass}>
                  Profissional
                  <select
                    value={professionalId}
                    onChange={(event) => setProfessionalId(event.target.value)}
                    className={inputClass}
                  >
                    <option value="">Selecione o profissional</option>
                    {availableProfessionals.map((professional) => (
                      <option key={professional.id} value={professional.id}>
                        {professional.name}
                        {professional.specialty ? ' · ' + professional.specialty : ''}
                      </option>
                    ))}
                  </select>
                </label>
                {origin === APPOINTMENT_ORIGIN.INTERNAL ? (
                  <label className={labelClass}>
                    Sala ou equipamento
                    <select
                      value={locationId}
                      onChange={(event) => setLocationId(event.target.value)}
                      className={inputClass}
                    >
                      <option value="">Sem local específico</option>
                      {locations.map((location) => (
                        <option key={location.id} value={location.id}>
                          {location.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <div className="rounded-2xl bg-brandSecondary-soft p-4 text-sm text-textSecondary">
                    <MapPin size={17} className="mb-2 text-brandPrimary" />
                    {selectedProfessional?.clinicName || 'Clínica externa'}<br />
                    {selectedProfessional?.address || 'Endereço será informado pela clínica.'}<br />
                    {selectedProfessional?.phone || 'Contato não informado'}
                  </div>
                )}
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div>
              <StepTitle
                icon={CalendarClock}
                title="Data, horário e duração"
                description={
                  origin === APPOINTMENT_ORIGIN.INTERNAL
                    ? 'O sistema verificará conflitos de profissional e sala ao salvar.'
                    : 'Este horário aceita vários pacientes externos.'
                }
              />
              <div className="mt-6 grid gap-5 md:grid-cols-2">
                <label className={labelClass}>
                  Data e horário
                  <input
                    type="datetime-local"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  Duração
                  <select
                    value={durationMinutes}
                    onChange={(event) => setDurationMinutes(Number(event.target.value))}
                    className={inputClass}
                  >
                    {[15, 20, 30, 40, 45, 60, 90].map((minutes) => (
                      <option key={minutes} value={minutes}>
                        {minutes} minutos
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div>
              <StepTitle
                icon={CheckCircle2}
                title="Confirmação e lembrete"
                description="Defina quem acompanha o cliente e o que precisa ser lembrado."
              />
              <div className="mt-6 grid gap-5 md:grid-cols-2">
                <label className={labelClass}>
                  Consultor responsável
                  <select
                    value={consultantId}
                    onChange={(event) => setConsultantId(event.target.value)}
                    className={inputClass}
                  >
                    <option value="">Selecione o consultor</option>
                    {consultants.map((consultant) => (
                      <option key={consultant.id} value={consultant.id}>
                        {consultant.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={labelClass}>
                  Avisar antes
                  <select
                    value={reminderMinutes}
                    onChange={(event) => setReminderMinutes(Number(event.target.value))}
                    className={inputClass}
                  >
                    <option value={60}>1 hora</option>
                    <option value={180}>3 horas</option>
                    <option value={1440}>1 dia</option>
                    <option value={2880}>2 dias</option>
                  </select>
                </label>
                <label className={labelClass + ' md:col-span-2'}>
                  Observações
                  <textarea
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    rows={5}
                    placeholder="Orientações, documentos, motivo da consulta ou observações do cliente..."
                    className={inputClass + ' resize-none'}
                  />
                </label>
              </div>
            </div>
          ) : null}

          {step === 4 ? (
            <div>
              <StepTitle
                icon={CheckCircle2}
                title="Revise e confirme"
                description="Confira os dados antes de inserir o compromisso na agenda."
              />
              <div className="mt-6 grid gap-3 md:grid-cols-2">
                <ReviewCard label="Cliente" value={selectedCustomer?.name || 'Não selecionado'} />
                <ReviewCard label="Tipo" value={TYPE_LABELS[type]} />
                <ReviewCard label="Origem" value={ORIGIN_LABELS[origin]} />
                <ReviewCard label="Profissional" value={selectedProfessional?.name || 'Não selecionado'} />
                <ReviewCard label="Consultor" value={selectedConsultant?.name || 'Não selecionado'} />
                <ReviewCard
                  label="Data e horário"
                  value={date ? new Date(date).toLocaleString('pt-BR') : 'Não informado'}
                />
                <ReviewCard label="Duração" value={durationMinutes + ' minutos'} />
              </div>
            </div>
          ) : null}
        </div>

        <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-border bg-surface/95 p-4 backdrop-blur-xl md:px-6">
          <button
            type="button"
            onClick={() => setStep((current) => Math.max(0, current - 1))}
            disabled={step === 0}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-semibold disabled:opacity-40"
          >
            <ArrowLeft size={16} /> Anterior
          </button>
          {step === 4 ? (
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brandPrimary px-5 text-sm font-semibold text-white disabled:opacity-50"
            >
              <CheckCircle2 size={17} /> {saving ? 'Salvando...' : 'Criar compromisso'}
            </button>
          ) : (
            <button
              type="button"
              onClick={nextStep}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brandPrimary px-5 text-sm font-semibold text-white"
            >
              Continuar <ArrowRight size={16} />
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

function StepTitle({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof UserRound;
  title: string;
  description: string;
}) {
  return (
    <div className="flex gap-4 border-b border-border pb-5">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brandPrimary-soft text-brandPrimary">
        <Icon size={21} />
      </span>
      <div>
        <h3 className="font-display text-2xl font-semibold text-textPrimary">{title}</h3>
        <p className="mt-2 text-sm leading-6 text-textSecondary">{description}</p>
      </div>
    </div>
  );
}

function ReviewCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-background p-4">
      <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-textMuted">
        {label}
      </p>
      <p className="mt-2 font-semibold text-textPrimary">{value}</p>
    </div>
  );
}
