'use client';

import { useState } from 'react';
import { api, type EyeInput, type Prescription } from '@/lib/api';

interface EyeFormState { spherical: string; cylinder: string; axis: string; addition: string; prism: string; prismBase: string }
const emptyEye: EyeFormState = { spherical: '', cylinder: '', axis: '', addition: '', prism: '', prismBase: '' };

function eyeFromPrescription(prescription: Prescription | undefined, eye: 'od' | 'oe'): EyeFormState {
  if (!prescription) return { ...emptyEye };
  const prefix = eye === 'od' ? 'od' : 'oe';
  return {
    spherical: prescription[`${prefix}Spherical`] ?? '', cylinder: prescription[`${prefix}Cylinder`] ?? '',
    axis: prescription[`${prefix}Axis`]?.toString() ?? '', addition: prescription[`${prefix}Addition`] ?? '',
    prism: prescription[`${prefix}Prism`] ?? '', prismBase: prescription[`${prefix}PrismBase`] ?? '',
  };
}

function toEyeInput(eye: EyeFormState): EyeInput | undefined {
  if (!Object.values(eye).some(Boolean)) return undefined;
  return { spherical: eye.spherical ? Number(eye.spherical) : undefined, cylinder: eye.cylinder ? Number(eye.cylinder) : undefined, axis: eye.axis ? Number(eye.axis) : undefined, addition: eye.addition ? Number(eye.addition) : undefined, prism: eye.prism ? Number(eye.prism) : undefined, prismBase: eye.prismBase || undefined };
}

function EyeRow({ label, value, onChange }: { label: string; value: EyeFormState; onChange: (next: EyeFormState) => void }) {
  const fields: { key: keyof EyeFormState; props?: React.InputHTMLAttributes<HTMLInputElement> }[] = [
    { key: 'spherical', props: { type: 'number', step: 0.25 } }, { key: 'cylinder', props: { type: 'number', step: 0.25 } },
    { key: 'axis', props: { type: 'number', min: 0, max: 180 } }, { key: 'addition', props: { type: 'number', step: 0.25 } },
    { key: 'prism', props: { type: 'number', step: 0.25 } }, { key: 'prismBase' },
  ];
  return <><div className="rx-cell rx-eye">{label}</div>{fields.map(({ key, props }) => <div className="rx-cell" key={key}><input {...props} aria-label={`${label} ${key}`} className="input" style={{ height: 30, textAlign: 'center', padding: 0 }} value={value[key]} onChange={(e) => onChange({ ...value, [key]: e.target.value })} /></div>)}</>;
}

export function NovaReceitaForm({ customerId, prescription, onCreated, onCancel }: { customerId: string; prescription?: Prescription; onCreated: () => void; onCancel?: () => void }) {
  const editing = Boolean(prescription);
  const [professionalName, setProfessionalName] = useState(prescription?.professionalName ?? '');
  const [issuedAt, setIssuedAt] = useState(() => (prescription?.issuedAt ? new Date(prescription.issuedAt) : new Date()).toISOString().slice(0, 10));
  const [expiresAt, setExpiresAt] = useState(() => prescription?.expiresAt ? new Date(prescription.expiresAt).toISOString().slice(0, 10) : '');
  const [notes, setNotes] = useState(prescription?.notes ?? '');
  const [od, setOd] = useState(() => eyeFromPrescription(prescription, 'od'));
  const [oe, setOe] = useState(() => eyeFromPrescription(prescription, 'oe'));
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault(); setError(null); setLoading(true);
    const input = { professionalName: professionalName || undefined, issuedAt: new Date(issuedAt).toISOString(), expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined, notes: notes || undefined, od: toEyeInput(od), oe: toEyeInput(oe) };
    try { if (prescription) await api.updatePrescription(prescription.id, input); else await api.createPrescription(customerId, input); onCreated(); }
    catch { setError(`Não foi possível ${editing ? 'atualizar' : 'salvar'} a receita. Verifique os valores e tente novamente.`); }
    finally { setLoading(false); }
  }

  return <form className="card" style={{ marginBottom: 16 }} onSubmit={handleSubmit}>
    {error && <div className="auth-error" role="alert">{error}</div>}
    <div className="card-title"><h3>{editing ? 'Editar receita' : 'Dados da receita'}</h3></div>
    <div className="form-grid"><div className="field"><label htmlFor="professional">Profissional</label><input id="professional" value={professionalName} onChange={(e) => setProfessionalName(e.target.value)} /></div><div className="field"><label htmlFor="issuedAt">Data da receita</label><input id="issuedAt" type="date" required value={issuedAt} onChange={(e) => setIssuedAt(e.target.value)} /></div><div className="field"><label htmlFor="expiresAt">Validade</label><input id="expiresAt" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} /></div></div>
    <div className="card-title" style={{ marginTop: 20 }}><h3>Refração</h3></div><div className="rx-grid-scroll"><div className="rx-grid"><div />{['ESF', 'CIL', 'EIXO', 'ADIÇÃO', 'PRISMA', 'BASE'].map((x) => <div className="rx-cell rx-head" key={x}>{x}</div>)}<EyeRow label="OD" value={od} onChange={setOd} /><EyeRow label="OE" value={oe} onChange={setOe} /></div></div>
    <div className="field" style={{ marginTop: 16 }}><label htmlFor="notes">Observações</label><textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
    <div className="actions" style={{ marginLeft: 0, marginTop: 16 }}><button className="btn btn-primary" type="submit" disabled={loading}>{loading ? 'Salvando...' : editing ? 'Salvar nova versão' : 'Salvar receita'}</button>{onCancel && <button className="btn btn-secondary" type="button" onClick={onCancel}>Cancelar</button>}</div>
  </form>;
}
