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

function EyeRow({ label, value, onChange }: { label: string; value: EyeFormState; onChange: (next: EyeFormState) => void }) {
  return (
    <>
      <div className="rx-cell rx-eye">{label}</div>
      <div className="rx-cell">
        <input
          className="input"
          style={{ height: 30, textAlign: 'center', padding: 0 }}
          type="number"
          step="0.25"
          value={value.spherical}
          onChange={(e) => onChange({ ...value, spherical: e.target.value })}
        />
      </div>
      <div className="rx-cell">
        <input
          className="input"
          style={{ height: 30, textAlign: 'center', padding: 0 }}
          type="number"
          step="0.25"
          value={value.cylinder}
          onChange={(e) => onChange({ ...value, cylinder: e.target.value })}
        />
      </div>
      <div className="rx-cell">
        <input
          className="input"
          style={{ height: 30, textAlign: 'center', padding: 0 }}
          type="number"
          min="0"
          max="180"
          value={value.axis}
          onChange={(e) => onChange({ ...value, axis: e.target.value })}
        />
      </div>
      <div className="rx-cell">
        <input
          className="input"
          style={{ height: 30, textAlign: 'center', padding: 0 }}
          type="number"
          step="0.25"
          value={value.addition}
          onChange={(e) => onChange({ ...value, addition: e.target.value })}
        />
      </div>
      <div className="rx-cell">
        <input
          className="input"
          style={{ height: 30, textAlign: 'center', padding: 0 }}
          type="number"
          step="0.25"
          value={value.prism}
          onChange={(e) => onChange({ ...value, prism: e.target.value })}
        />
      </div>
      <div className="rx-cell">
        <input
          className="input"
          style={{ height: 30, textAlign: 'center', padding: 0 }}
          value={value.prismBase}
          onChange={(e) => onChange({ ...value, prismBase: e.target.value })}
        />
      </div>
    </>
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
    <form className="card" style={{ marginBottom: 16 }} onSubmit={handleSubmit}>
      {error && <div className="auth-error">{error}</div>}

      <div className="card-title">
        <h3>Dados da receita</h3>
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="professional">Profissional</label>
          <input id="professional" value={professionalName} onChange={(e) => setProfessionalName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="issuedAt">Data da receita</label>
          <input id="issuedAt" type="date" required value={issuedAt} onChange={(e) => setIssuedAt(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="expiresAt">Validade</label>
          <input id="expiresAt" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
        </div>
      </div>

      <div className="card-title" style={{ marginTop: 20 }}>
        <h3>Refração</h3>
      </div>
      <div className="rx-grid-scroll">
        <div className="rx-grid">
          <div />
          {['ESF', 'CIL', 'EIXO', 'ADIÇÃO', 'PRISMA', 'BASE'].map((x) => (
            <div className="rx-cell rx-head" key={x}>
              {x}
            </div>
          ))}
          <EyeRow label="OD" value={od} onChange={setOd} />
          <EyeRow label="OE" value={oe} onChange={setOe} />
        </div>
      </div>

      <div className="field" style={{ marginTop: 16 }}>
        <label htmlFor="notes">Observações</label>
        <textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>

      <div className="actions" style={{ marginLeft: 0, marginTop: 16 }}>
        <button className="btn btn-primary" type="submit" disabled={loading}>
          {loading ? 'Salvando...' : 'Salvar receita'}
        </button>
      </div>
    </form>
  );
}
