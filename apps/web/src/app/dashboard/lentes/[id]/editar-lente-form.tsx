'use client';

import { useState } from 'react';
import { api, ApiError, type Lens } from '@/lib/api';

const DESIGNS = ['MONOFOCAL', 'BIFOCAL', 'MULTIFOCAL', 'OCUPACIONAL'];

export function EditarLenteForm({ lens, onSaved, onCancel }: { lens: Lens; onSaved: () => void; onCancel: () => void }) {
  const [manufacturer, setManufacturer] = useState(lens.manufacturer);
  const [line, setLine] = useState(lens.line);
  const [design, setDesign] = useState(lens.design);
  const [material, setMaterial] = useState(lens.material ?? '');
  const [price, setPrice] = useState(lens.price ?? '');
  const [refractiveIndex, setRefractiveIndex] = useState(lens.refractiveIndex ?? '');
  const [treatments, setTreatments] = useState(lens.treatments.join(', '));
  const [rangeSphericalMin, setRangeSphericalMin] = useState(lens.rangeSphericalMin ?? '');
  const [rangeSphericalMax, setRangeSphericalMax] = useState(lens.rangeSphericalMax ?? '');
  const [rangeCylinderMin, setRangeCylinderMin] = useState(lens.rangeCylinderMin ?? '');
  const [rangeCylinderMax, setRangeCylinderMax] = useState(lens.rangeCylinderMax ?? '');
  const [notes, setNotes] = useState(lens.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!manufacturer.trim() || !line.trim()) {
      setError('Informe fabricante e linha.');
      return;
    }
    setSaving(true);
    try {
      await api.updateLens(lens.id, {
        manufacturer: manufacturer.trim(),
        line: line.trim(),
        design,
        material: material.trim() || undefined,
        price: price === '' ? undefined : Number(price),
        refractiveIndex: refractiveIndex === '' ? undefined : Number(refractiveIndex),
        treatments: treatments
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        rangeSphericalMin: rangeSphericalMin === '' ? undefined : Number(rangeSphericalMin),
        rangeSphericalMax: rangeSphericalMax === '' ? undefined : Number(rangeSphericalMax),
        rangeCylinderMin: rangeCylinderMin === '' ? undefined : Number(rangeCylinderMin),
        rangeCylinderMax: rangeCylinderMax === '' ? undefined : Number(rangeCylinderMax),
        notes: notes.trim() || undefined,
      });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? 'Não foi possível salvar a lente.' : 'Erro inesperado.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card" style={{ marginBottom: 16 }} onSubmit={handleSubmit}>
      {error && <div className="auth-error">{error}</div>}
      <div className="card-title">
        <h3>Editar lente</h3>
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="edit-manufacturer">Fabricante</label>
          <input id="edit-manufacturer" required value={manufacturer} onChange={(e) => setManufacturer(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="edit-line">Linha</label>
          <input id="edit-line" required value={line} onChange={(e) => setLine(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="edit-design">Design</label>
          <select id="edit-design" value={design} onChange={(e) => setDesign(e.target.value)}>
            {DESIGNS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="edit-lens-material">Material</label>
          <input id="edit-lens-material" value={material} onChange={(e) => setMaterial(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="edit-refractive">Índice refrativo</label>
          <input
            id="edit-refractive"
            type="number"
            step="0.01"
            value={refractiveIndex}
            onChange={(e) => setRefractiveIndex(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="edit-price">Preço de venda (R$)</label>
          <input
            id="edit-price"
            type="number"
            step="0.01"
            min="0"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </div>
        <div className="field" style={{ gridColumn: 'span 2' }}>
          <label htmlFor="edit-treatments">Tratamentos (separados por vírgula)</label>
          <input id="edit-treatments" value={treatments} onChange={(e) => setTreatments(e.target.value)} />
        </div>
      </div>

      <div className="section-title" style={{ marginTop: 20 }}>
        Faixa de fabricação
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="edit-sphMin">Esférico mínimo</label>
          <input
            id="edit-sphMin"
            type="number"
            step="0.25"
            value={rangeSphericalMin}
            onChange={(e) => setRangeSphericalMin(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="edit-sphMax">Esférico máximo</label>
          <input
            id="edit-sphMax"
            type="number"
            step="0.25"
            value={rangeSphericalMax}
            onChange={(e) => setRangeSphericalMax(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="edit-cylMin">Cilíndrico mínimo</label>
          <input
            id="edit-cylMin"
            type="number"
            step="0.25"
            value={rangeCylinderMin}
            onChange={(e) => setRangeCylinderMin(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="edit-cylMax">Cilíndrico máximo</label>
          <input
            id="edit-cylMax"
            type="number"
            step="0.25"
            value={rangeCylinderMax}
            onChange={(e) => setRangeCylinderMax(e.target.value)}
          />
        </div>
        <div className="field" style={{ gridColumn: 'span 2' }}>
          <label htmlFor="edit-lens-notes">Observações</label>
          <input id="edit-lens-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>
      <div className="actions" style={{ marginLeft: 0, marginTop: 16 }}>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Salvando...' : 'Salvar alterações'}
        </button>
      </div>
    </form>
  );
}
