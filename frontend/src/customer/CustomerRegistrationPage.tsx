import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, LocateFixed, Loader2, Save, SkipForward, Trash2, UserRound } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';

import { PageHeader, SurfaceCard } from '../components/PageChrome';
import { checkPhone, createCustomer, CustomerApiError, deleteCustomer, getCustomer, lookupCep, saveOpticalProfile, updateCustomer } from '../services/customerApi';
import { RegistrationStepper } from './RegistrationStepper';
import {
  REGISTRATION_STEP,
  type AddressDraft,
  type MeasurementDraft,
  type OpticalProfileDraft,
  type PersonalDataDraft,
  type PrescriptionDraft,
  type RegistrationStep,
} from './customerForm.types';
import { formatCep, formatCpf, formatPhone, validateStep } from './customerForm.validation';
import { useRegistrationDraft } from './useRegistrationDraft';

interface FieldProps {
  label: string;
  name: string;
  value: string;
  error?: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
  onChange(value: string): void;
  onBlur?(): void;
}

function Field({ label, name, value, error, type = 'text', placeholder, required, onChange, onBlur }: FieldProps) {
  const errorId = `${name}-error`;
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.24em] text-textMuted">
        {label}{required ? <span className="ml-1 text-danger">*</span> : null}
      </span>
      <input
        name={name}
        type={type}
        value={value}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        className={`w-full rounded-2xl border bg-surface px-4 py-3 text-sm text-textPrimary outline-none transition placeholder:text-textMuted ${
          error ? 'border-danger focus:ring-danger/15' : 'border-border/70 focus:border-brandPrimary focus:ring-brandPrimary/15'
        } focus:ring-2`}
      />
      {error ? <span id={errorId} className="mt-1.5 block text-xs font-medium text-danger">{error}</span> : null}
    </label>
  );
}

function PersonalStep({
  value,
  errors,
  checkingPhone,
  existingCustomer,
  onChange,
  onCheckPhone,
  onOpenExisting,
}: {
  value: PersonalDataDraft;
  errors: Record<string, string>;
  checkingPhone: boolean;
  existingCustomer: { id: string; name: string } | null;
  onChange(field: keyof PersonalDataDraft, value: string): void;
  onCheckPhone(): void;
  onOpenExisting(): void;
}) {
  return (
    <SurfaceCard className="p-5 sm:p-7">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-brandPrimary">Etapa 1</p>
        <h2 className="mt-2 font-display text-2xl font-semibold text-textPrimary">Quem é o cliente?</h2>
        <p className="mt-2 text-sm text-textSecondary">Comece pelos dados essenciais. CPF e demais informações são opcionais.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Nome completo" name="name" value={value.name} error={errors.name} required onChange={(next) => onChange('name', next)} />
        </div>
        <div>
          <Field
            label="WhatsApp"
            name="phone"
            value={value.phone}
            error={errors.phone}
            placeholder="(85) 99999-0000"
            required
            onChange={(next) => onChange('phone', formatPhone(next))}
            onBlur={onCheckPhone}
          />
          {checkingPhone ? <p className="mt-2 flex items-center gap-2 text-xs text-textMuted"><Loader2 size={13} className="animate-spin" /> Verificando número...</p> : null}
          {existingCustomer ? (
            <button type="button" onClick={onOpenExisting} className="mt-2 text-left text-xs font-semibold text-warning hover:underline">
              Este WhatsApp já pertence a {existingCustomer.name}. Abrir cadastro.
            </button>
          ) : null}
        </div>
        <Field label="CPF (opcional)" name="cpf" value={value.cpf} error={errors.cpf} placeholder="000.000.000-00" onChange={(next) => onChange('cpf', formatCpf(next))} />
        <Field label="E-mail" name="email" value={value.email} error={errors.email} type="email" onChange={(next) => onChange('email', next)} />
        <Field label="Nascimento" name="birthDate" value={value.birthDate} error={errors.birthDate} type="date" onChange={(next) => onChange('birthDate', next)} />
        <label className="block">
          <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.24em] text-textMuted">Gênero</span>
          <select value={value.gender} onChange={(event) => onChange('gender', event.target.value)} className="w-full rounded-2xl border border-border/70 bg-surface px-4 py-3 text-sm text-textPrimary outline-none focus:border-brandPrimary">
            <option value="">Não informado</option>
            <option value="Feminino">Feminino</option>
            <option value="Masculino">Masculino</option>
            <option value="Outro">Outro</option>
          </select>
        </label>
        <Field label="Tags" name="tags" value={value.tags} placeholder="VIP, multifocal, indicação" onChange={(next) => onChange('tags', next)} />
        <div className="sm:col-span-2">
          <label className="block">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.24em] text-textMuted">Preferências e observações</span>
            <textarea rows={4} value={value.preferences} onChange={(event) => onChange('preferences', event.target.value)} className="w-full resize-none rounded-2xl border border-border/70 bg-surface px-4 py-3 text-sm text-textPrimary outline-none focus:border-brandPrimary focus:ring-2 focus:ring-brandPrimary/15" />
          </label>
        </div>
      </div>
    </SurfaceCard>
  );
}

function AddressStep({
  value,
  errors,
  loadingCep,
  cepMessage,
  onChange,
}: {
  value: AddressDraft;
  errors: Record<string, string>;
  loadingCep: boolean;
  cepMessage: string;
  onChange(field: keyof AddressDraft, value: string): void;
}) {
  return (
    <SurfaceCard className="p-5 sm:p-7">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-brandPrimary">Etapa 2</p>
        <h2 className="mt-2 font-display text-2xl font-semibold text-textPrimary">Onde podemos encontrar o cliente?</h2>
        <p className="mt-2 text-sm text-textSecondary">O CEP tenta completar o endereço, mas todos os campos continuam editáveis.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-6">
        <div className="sm:col-span-2">
          <Field label="CEP" name="cep" value={value.cep} error={errors.cep} required placeholder="00000-000" onChange={(next) => onChange('cep', formatCep(next))} />
          <p className="mt-2 flex min-h-4 items-center gap-2 text-xs text-textMuted">
            {loadingCep ? <><Loader2 size={13} className="animate-spin" /> Buscando endereço...</> : cepMessage}
          </p>
        </div>
        <div className="sm:col-span-4"><Field label="Logradouro" name="street" value={value.street} onChange={(next) => onChange('street', next)} /></div>
        <div className="sm:col-span-2"><Field label="Número" name="number" value={value.number} error={errors.number} required placeholder="123 ou s/n" onChange={(next) => onChange('number', next)} /></div>
        <div className="sm:col-span-4"><Field label="Complemento" name="complement" value={value.complement} onChange={(next) => onChange('complement', next)} /></div>
        <div className="sm:col-span-2"><Field label="Bairro" name="neighborhood" value={value.neighborhood} onChange={(next) => onChange('neighborhood', next)} /></div>
        <div className="sm:col-span-3"><Field label="Cidade" name="city" value={value.city} onChange={(next) => onChange('city', next)} /></div>
        <div className="sm:col-span-1"><Field label="UF" name="state" value={value.state} onChange={(next) => onChange('state', next.toUpperCase().slice(0, 2))} /></div>
      </div>
    </SurfaceCard>
  );
}

function EyeFields({ side, value, errors, onChange }: {
  side: 'od' | 'oe';
  value: PrescriptionDraft;
  errors: Record<string, string>;
  onChange(field: keyof PrescriptionDraft, value: string | boolean): void;
}) {
  const label = side === 'od' ? 'Olho direito (OD)' : 'Olho esquerdo (OE)';
  const fields = [
    ['Sférico', `${side}Spherical`],
    ['Cilíndrico', `${side}Cylindrical`],
    ['Eixo', `${side}Axis`],
    ['Adição', `${side}Addition`],
  ] as const;
  return (
    <div className="rounded-2xl border border-border/70 bg-surface-alt/60 p-4">
      <h3 className="mb-4 text-sm font-semibold text-textPrimary">{label}</h3>
      <div className="grid grid-cols-2 gap-3">
        {fields.map(([fieldLabel, field]) => (
          <Field key={field} label={fieldLabel} name={field} value={String(value[field])} error={errors[`prescription.${field}`]} type="number" onChange={(next) => onChange(field, next)} />
        ))}
      </div>
    </div>
  );
}

function OpticalStep({
  value,
  errors,
  onChange,
  onPrescriptionChange,
  onMeasurementChange,
}: {
  value: OpticalProfileDraft;
  errors: Record<string, string>;
  onChange(field: keyof Omit<OpticalProfileDraft, 'prescription' | 'measurement'>, value: string): void;
  onPrescriptionChange(field: keyof PrescriptionDraft, value: string | boolean): void;
  onMeasurementChange(field: keyof MeasurementDraft, value: string | boolean): void;
}) {
  return (
    <div className="space-y-5">
      <SurfaceCard className="p-5 sm:p-7">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-brandPrimary">Etapa 3 · opcional</p>
          <h2 className="mt-2 font-display text-2xl font-semibold text-textPrimary">Perfil óptico inicial</h2>
          <p className="mt-2 text-sm text-textSecondary">Registre o que já sabe. Esse perfil vira um histórico e pode ser complementado depois.</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Lente atual" name="currentLens" value={value.currentLens} onChange={(next) => onChange('currentLens', next)} />
          <Field label="Lente preferida" name="preferredLens" value={value.preferredLens} onChange={(next) => onChange('preferredLens', next)} />
          <Field label="Uso principal" name="primaryUse" value={value.primaryUse} placeholder="Trabalho, direção, leitura..." onChange={(next) => onChange('primaryUse', next)} />
          <Field label="Sensibilidades" name="sensitivity" value={value.sensitivity} placeholder="Luz, peso, adaptação..." onChange={(next) => onChange('sensitivity', next)} />
        </div>
      </SurfaceCard>

      <SurfaceCard className="p-5 sm:p-7">
        <label className="flex cursor-pointer items-center justify-between gap-4">
          <div><h3 className="font-display text-xl font-semibold text-textPrimary">Adicionar primeira receita</h3><p className="mt-1 text-sm text-textSecondary">A receita fica registrada sem substituir as futuras.</p></div>
          <input type="checkbox" checked={value.prescription.enabled} onChange={(event) => onPrescriptionChange('enabled', event.target.checked)} className="h-5 w-5 accent-brandPrimary" />
        </label>
        {value.prescription.enabled ? (
          <div className="mt-6 space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Médico / optometrista" name="doctor" value={value.prescription.doctor} onChange={(next) => onPrescriptionChange('doctor', next)} />
              <Field label="Validade" name="validUntil" type="date" value={value.prescription.validUntil} onChange={(next) => onPrescriptionChange('validUntil', next)} />
            </div>
            <div className="grid gap-4 xl:grid-cols-2">
              <EyeFields side="od" value={value.prescription} errors={errors} onChange={onPrescriptionChange} />
              <EyeFields side="oe" value={value.prescription} errors={errors} onChange={onPrescriptionChange} />
            </div>
          </div>
        ) : null}
      </SurfaceCard>

      <SurfaceCard className="p-5 sm:p-7">
        <label className="flex cursor-pointer items-center justify-between gap-4">
          <div><h3 className="font-display text-xl font-semibold text-textPrimary">Adicionar medições</h3><p className="mt-1 text-sm text-textSecondary">DP, DNP, alturas e medidas da armação.</p></div>
          <input type="checkbox" checked={value.measurement.enabled} onChange={(event) => onMeasurementChange('enabled', event.target.checked)} className="h-5 w-5 accent-brandPrimary" />
        </label>
        {value.measurement.enabled ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block"><span className="mb-2 block text-xs font-semibold uppercase tracking-[0.24em] text-textMuted">Referência</span><select value={value.measurement.reference} onChange={(event) => onMeasurementChange('reference', event.target.value)} className="w-full rounded-2xl border border-border/70 bg-surface px-4 py-3 text-sm"><option value="FAR">Longe</option><option value="NEAR">Perto</option></select></label>
            {(['dp', 'dnpOd', 'dnpOe', 'heightOd', 'heightOe', 'bridge', 'vertexDistance'] as const).map((field) => (
              <Field key={field} label={field.replace(/([A-Z])/g, ' $1').toUpperCase()} name={field} type="number" value={value.measurement[field]} onChange={(next) => onMeasurementChange(field, next)} />
            ))}
          </div>
        ) : null}
      </SurfaceCard>
    </div>
  );
}

function ReviewStep({ name, phone, address, optical }: { name: string; phone: string; address: AddressDraft; optical: OpticalProfileDraft }) {
  const opticalFilled = optical.prescription.enabled || optical.measurement.enabled || Boolean(optical.currentLens || optical.preferredLens);
  return (
    <SurfaceCard className="p-5 sm:p-7">
      <div className="mb-6"><p className="text-xs font-semibold uppercase tracking-[0.28em] text-brandPrimary">Etapa 4</p><h2 className="mt-2 font-display text-2xl font-semibold text-textPrimary">Revise antes de cadastrar</h2></div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border/70 bg-surface-alt/60 p-5"><UserRound className="text-brandPrimary" /><h3 className="mt-4 font-semibold text-textPrimary">{name || 'Cliente'}</h3><p className="mt-1 text-sm text-textSecondary">{phone}</p></div>
        <div className="rounded-2xl border border-border/70 bg-surface-alt/60 p-5"><LocateFixed className="text-brandPrimary" /><h3 className="mt-4 font-semibold text-textPrimary">Endereço</h3><p className="mt-1 text-sm text-textSecondary">{address.street || 'Preenchimento manual'} · {address.number}<br />{address.city} {address.state}</p></div>
        <div className="rounded-2xl border border-border/70 bg-surface-alt/60 p-5"><CheckCircle2 className="text-brandPrimary" /><h3 className="mt-4 font-semibold text-textPrimary">Perfil óptico</h3><p className="mt-1 text-sm text-textSecondary">{opticalFilled ? 'Será salvo junto ao dossiê.' : 'Será preenchido depois.'}</p></div>
      </div>
    </SurfaceCard>
  );
}

export function CustomerRegistrationPage() {
  const navigate = useNavigate();
  const { customerId } = useParams();
  const isEditing = Boolean(customerId);
  const { draft, updateDraft, replaceDraft, clearDraft, dirty } = useRegistrationDraft();
  const [step, setStep] = useState<RegistrationStep>(REGISTRATION_STEP.PERSONAL);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [checkingPhone, setCheckingPhone] = useState(false);
  const [existingCustomer, setExistingCustomer] = useState<{ id: string; name: string } | null>(null);
  const [loadingCep, setLoadingCep] = useState(false);
  const [cepMessage, setCepMessage] = useState('Digite o CEP para buscar automaticamente.');
  const [submitting, setSubmitting] = useState(false);
  const [formMessage, setFormMessage] = useState('');
  const [loadingCustomer, setLoadingCustomer] = useState(isEditing);
  const [confirmAction, setConfirmAction] = useState<'discard' | 'delete' | null>(null);
  const idempotencyKey = useRef(globalThis.crypto?.randomUUID?.() ?? `optic-${Date.now()}`);

  useEffect(() => {
    if (!customerId) return;
    getCustomer(customerId)
      .then((customer) => {
        replaceDraft({
          personal: { name: customer.name, phone: customer.phone, cpf: customer.cpf || '', email: customer.email || '', birthDate: customer.birthDate || '', gender: customer.gender || '', tags: customer.tags.join(', '), preferences: customer.preferences || '' },
          address: { cep: customer.address?.cep || '', number: customer.address?.number || '', street: customer.address?.street || '', complement: customer.address?.complement || '', neighborhood: customer.address?.neighborhood || '', city: customer.address?.city || '', state: customer.address?.state || '' },
          optical: { ...draft.optical, currentLens: customer.opticalProfile?.currentLens || '', preferredLens: customer.opticalProfile?.preferredLens || '', primaryUse: customer.opticalProfile?.primaryUse || '', sensitivity: customer.opticalProfile?.sensitivity || '', adaptation: customer.opticalProfile?.adaptation || '', notes: customer.opticalProfile?.notes || '' },
        });
      })
      .catch((error) => setFormMessage(error instanceof Error ? error.message : 'Não foi possível carregar o cliente.'))
      .finally(() => setLoadingCustomer(false));
  }, [customerId, replaceDraft]);

  useEffect(() => {
    const digits = draft.address.cep.replace(/\D/g, '');
    if (digits.length !== 8) return;
    const controller = new AbortController();
    setLoadingCep(true);
    setCepMessage('');
    lookupCep(digits, controller.signal)
      .then((result) => {
        if (result.found && result.address) {
          updateDraft((current) => ({
            ...current,
            address: {
              ...current.address,
              street: result.address?.street || current.address.street,
              neighborhood: result.address?.neighborhood || current.address.neighborhood,
              city: result.address?.city || current.address.city,
              state: result.address?.state || current.address.state,
            },
          }));
          setCepMessage('Endereço encontrado. Você pode editar os campos.');
        } else {
          setCepMessage('CEP não encontrado. Preencha o endereço manualmente.');
        }
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setCepMessage('Busca indisponível. Preencha manualmente.');
      })
      .finally(() => setLoadingCep(false));
    return () => controller.abort();
  }, [draft.address.cep, updateDraft]);

  const opticalFilled = useMemo(() => (
    draft.optical.prescription.enabled
    || draft.optical.measurement.enabled
    || Boolean(draft.optical.currentLens || draft.optical.preferredLens || draft.optical.primaryUse || draft.optical.notes)
  ), [draft.optical]);

  const setPersonal = (field: keyof PersonalDataDraft, value: string) => updateDraft((current) => ({ ...current, personal: { ...current.personal, [field]: value } }));
  const setAddress = (field: keyof AddressDraft, value: string) => updateDraft((current) => ({ ...current, address: { ...current.address, [field]: value } }));
  const setOptical = (field: keyof Omit<OpticalProfileDraft, 'prescription' | 'measurement'>, value: string) => updateDraft((current) => ({ ...current, optical: { ...current.optical, [field]: value } }));
  const setPrescription = (field: keyof PrescriptionDraft, value: string | boolean) => updateDraft((current) => ({ ...current, optical: { ...current.optical, prescription: { ...current.optical.prescription, [field]: value } } }));
  const setMeasurement = (field: keyof MeasurementDraft, value: string | boolean) => updateDraft((current) => ({ ...current, optical: { ...current.optical, measurement: { ...current.optical.measurement, [field]: value } } }));

  const verifyPhone = async () => {
    if (isEditing || draft.personal.phone.replace(/\D/g, '').length < 10) return;
    setCheckingPhone(true);
    try {
      const result = await checkPhone(draft.personal.phone);
      setExistingCustomer(result.existingCustomer ?? null);
    } catch {
      setExistingCustomer(null);
    } finally {
      setCheckingPhone(false);
    }
  };

  const goNext = () => {
    const nextErrors = validateStep(step, draft);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setFormMessage('Revise os campos destacados para continuar.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setFormMessage('');
    setStep(Math.min(REGISTRATION_STEP.REVIEW, step + 1) as RegistrationStep);
  };

  const submit = async () => {
    const personalErrors = validateStep(REGISTRATION_STEP.PERSONAL, draft);
    const addressErrors = validateStep(REGISTRATION_STEP.ADDRESS, draft);
    const opticalErrors = validateStep(REGISTRATION_STEP.OPTICAL, draft);
    const allErrors = { ...personalErrors, ...addressErrors, ...opticalErrors };
    if (Object.keys(allErrors).length) {
      setErrors(allErrors);
      setFormMessage('Existem campos que precisam de revisão.');
      return;
    }
    setSubmitting(true);
    setFormMessage('');
    try {
      const created = isEditing && customerId ? { customer: await updateCustomer(customerId, draft) } : await createCustomer(draft);
      if (opticalFilled && !isEditing) {
        try {
          await saveOpticalProfile(created.customer.id, draft, idempotencyKey.current);
        } catch {
          sessionStorage.setItem(`opticore:pending-optical:${created.customer.id}`, idempotencyKey.current);
        }
      }
      clearDraft();
      navigate(`/crm/${created.customer.id}`);
    } catch (error) {
      if (error instanceof CustomerApiError) {
        setErrors(error.payload.fieldErrors ?? {});
        setExistingCustomer(error.payload.existingCustomer ?? null);
        setFormMessage(error.message);
      } else {
        setFormMessage('Não foi possível cadastrar agora. Tente novamente.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const removeCustomer = async () => {
    if (!customerId) return;
    setSubmitting(true);
    try { await deleteCustomer(customerId); clearDraft(); navigate('/crm'); }
    catch (error) { setFormMessage(error instanceof Error ? error.message : 'Não foi possível excluir o cliente.'); }
    finally { setSubmitting(false); }
  };

  const cancel = () => { if (dirty) { setConfirmAction('discard'); return; } clearDraft(); navigate('/crm'); };

  const confirmPendingAction = () => { const action = confirmAction; setConfirmAction(null); if (action === 'delete') void removeCustomer(); if (action === 'discard') { clearDraft(); navigate('/crm'); } };

  return (
    <div className="space-y-6 pb-28">
      {loadingCustomer ? <SurfaceCard className="grid min-h-[22rem] place-items-center p-8"><Loader2 className="animate-spin text-brandPrimary" /></SurfaceCard> : null}
      <PageHeader eyebrow="CRM · Novo cliente" title="Cadastro guiado de cliente" description="Preencha por etapas e acompanhe claramente o que falta. Dados ópticos podem ser adicionados agora ou depois." />
      {confirmAction ? <div className="fixed inset-0 z-[90] flex items-end bg-slate-950/45 p-4 backdrop-blur-sm lg:left-80 lg:items-center lg:justify-center"><section role="dialog" aria-modal="true" className="w-full max-w-md rounded-[2rem] border border-border bg-surface p-6 shadow-[0_30px_90px_-45px_rgba(0,0,0,0.65)]"><p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-textMuted">Confirmação</p><h2 className="mt-2 font-display text-2xl font-semibold text-textPrimary">{confirmAction === 'delete' ? 'Excluir cliente?' : 'Descartar alterações?'}</h2><p className="mt-3 text-sm leading-6 text-textSecondary">{confirmAction === 'delete' ? 'O cliente sairá da base ativa, mantendo o histórico para auditoria.' : 'As alterações não salvas deste cadastro serão perdidas.'}</p><div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><button type="button" onClick={() => setConfirmAction(null)} className="rounded-full border border-border px-4 py-3 text-sm font-semibold text-textSecondary">Continuar editando</button><button type="button" onClick={confirmPendingAction} className={'rounded-full px-5 py-3 text-sm font-semibold text-white ' + (confirmAction === 'delete' ? 'bg-danger' : 'bg-brandPrimary')}>{confirmAction === 'delete' ? 'Sim, excluir' : 'Descartar alterações'}</button></div></section></div> : null}
      <RegistrationStepper currentStep={step} onSelect={setStep} />
      {formMessage ? <div role="alert" className="rounded-2xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm font-medium text-danger">{formMessage}</div> : null}

      {step === REGISTRATION_STEP.PERSONAL ? <PersonalStep value={draft.personal} errors={errors} checkingPhone={checkingPhone} existingCustomer={existingCustomer} onChange={setPersonal} onCheckPhone={verifyPhone} onOpenExisting={() => existingCustomer && navigate(`/crm/${existingCustomer.id}`)} /> : null}
      {step === REGISTRATION_STEP.ADDRESS ? <AddressStep value={draft.address} errors={errors} loadingCep={loadingCep} cepMessage={cepMessage} onChange={setAddress} /> : null}
      {step === REGISTRATION_STEP.OPTICAL ? <OpticalStep value={draft.optical} errors={errors} onChange={setOptical} onPrescriptionChange={setPrescription} onMeasurementChange={setMeasurement} /> : null}
      {step === REGISTRATION_STEP.REVIEW ? <ReviewStep name={draft.personal.name} phone={draft.personal.phone} address={draft.address} optical={draft.optical} /> : null}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border/70 bg-surface/95 px-4 py-3 backdrop-blur lg:left-72">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          {isEditing ? <button type="button" onClick={() => setConfirmAction('delete')} disabled={submitting} className="inline-flex items-center gap-2 rounded-full border border-danger/30 px-4 py-3 text-sm font-semibold text-danger hover:bg-danger/5 disabled:opacity-50"><Trash2 size={17} /> Excluir cliente</button> : null}
          <button type="button" onClick={step === 0 ? cancel : () => setStep((step - 1) as RegistrationStep)} className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-3 text-sm font-semibold text-textSecondary hover:bg-surface-alt">
            <ArrowLeft size={17} /> {step === 0 ? 'Cancelar' : 'Voltar'}
          </button>
          <div className="flex items-center gap-3">
            {step === REGISTRATION_STEP.OPTICAL ? <button type="button" onClick={() => setStep(REGISTRATION_STEP.REVIEW)} className="hidden items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-textSecondary hover:bg-surface-alt sm:inline-flex"><SkipForward size={17} /> Preencher depois</button> : null}
            {step < REGISTRATION_STEP.REVIEW ? (
              <button type="button" onClick={goNext} className="inline-flex items-center gap-2 rounded-full bg-brandPrimary px-5 py-3 text-sm font-semibold text-white transition hover:bg-brandPrimary-hover">Continuar <ArrowRight size={17} /></button>
            ) : (
              <button type="button" disabled={submitting} onClick={submit} className="inline-flex items-center gap-2 rounded-full bg-brandPrimary px-5 py-3 text-sm font-semibold text-white transition hover:bg-brandPrimary-hover disabled:cursor-not-allowed disabled:opacity-60">
                {submitting ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />} {submitting ? (isEditing ? 'Salvando...' : 'Cadastrando...') : (isEditing ? 'Salvar alterações' : 'Cadastrar cliente')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

