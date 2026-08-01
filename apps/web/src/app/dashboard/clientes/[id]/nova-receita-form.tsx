'use client';

import { useState } from 'react';
import { api, type EyeInput } from '@/lib/api';

interface EyeFormState {
  spherical: string;
  cylinder: string;
  axis: string;
  addition: string;
  prism: string;
  prismBase: string;
}

const emptyEye: EyeFormState = { spherical: '', cylinder: '', axis: '', addition: '', prism: '', prismBase: '' };

function toEyeInput(eye: EyeFormState): EyeInput | undefined {
  const hasValue = Object.values(eye).some((v) => v !== '');
  if (!hasValue) return undefined;
  return {
    spherical: eye.spherical ? Number(eye.spherical) : undefined,
    cylinder: eye.cylinder ? Number(eye.cylinder) : undefined,
    axis: eye.axis ? Number(eye.axis) : undefined,
    addition: eye.addition ? Number(eye.addition) : undefined,
    prism: eye.prism ? Number(eye.prism) : undefined,
    prismBase: eye.prismBase || undefined,
  };
}

function EyeFields({
  label,
  value,
  onChange,
}: {
  label: string;
  value: EyeFormState;
  onChange: (next: EyeFormState) => void;
}) {
  return (
    <div>
      <div className="section-title">{label}</div>
      <div className="eye-grid">
        <div className="form-field">
          <label>Esférico</label>
          <input
            type="number"
            step="0.25"
            value={value.spherical}
            onChange={(e) => onChange({ ...value, spherical: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label>Cilíndrico</label>
          <input
            type="number"
            step="0.25"
            value={value.cylinder}
            onChange={(e) => onChange({ ...value, cylinder: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label>Eixo</label>
          <input
            type="number"
            min="0"
            max="180"
            value={value.axis}
            onChange={(e) => onChange({ ...value, axis: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label>Adição</label>
          <input
            type="number"
            step="0.25"
            value={value.addition}
            onChange={(e) => onChange({ ...value, addition: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label>Prisma</label>
          <input
            type="number"
            step="0.25"
            value={value.prism}
            onChange={(e) => onChange({ ...value, prism: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label>Base</label>
          <input value={value.prismBase} onChange={(e) => onChange({ ...value, prismBase: e.target.value })} />
        </div>
      </div>
    </div>
  );
}

export function NovaReceitaForm({ customerId, onCreated }: { customerId: string; onCreated: () => void }) {
  const [professionalName, setProfessionalName] = useState('');
  const [issuedAt, setIssuedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [expiresAt, setExpiresAt] = useState('');
  const [notes, setNotes] = useState('');
  const [od, setOd] = useState<EyeFormState>(emptyEye);
  const [oe, setOe] = useState<EyeFormState>(emptyEye);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.createPrescription(customerId, {
        professionalName: professionalName || undefined,
        issuedAt: new Date(issuedAt).toISOString(),
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
        notes: notes || undefined,
        od: toEyeInput(od),
        oe: toEyeInput(oe),
      });
      onCreated();
    } catch {
      setError('Não foi possível salvar a receita. Verifique os valores informados.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="form-card" style={{ maxWidth: '100%', marginBottom: 24 }} onSubmit={handleSubmit}>
      {error && <div className="auth-error">{error}</div>}

      <div className="form-grid">
        <div className="form-field">
          <label htmlFor="professional">Profissional</label>
          <input id="professional" value={professionalName} onChange={(e) => setProfessionalName(e.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor="issuedAt">Emitida em</label>
          <input id="issuedAt" type="date" required value={issuedAt} onChange={(e) => setIssuedAt(e.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor="expiresAt">Validade</label>
          <input id="expiresAt" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
        </div>
      </div>

      <EyeFields label="Olho direito (OD)" value={od} onChange={setOd} />
      <EyeFields label="Olho esquerdo (OE)" value={oe} onChange={setOe} />

      <div className="form-field" style={{ marginTop: 16 }}>
        <label htmlFor="notes">Observações</label>
        <input id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>

      <div className="form-actions">
        <button className="btn-primary" type="submit" disabled={loading}>
          {loading ? 'Salvando...' : 'Salvar receita'}
        </button>
      </div>
    </form>
  );
}
