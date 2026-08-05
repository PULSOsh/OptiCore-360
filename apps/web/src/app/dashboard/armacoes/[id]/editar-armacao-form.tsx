'use client';

import { useState } from 'react';
import { api, ApiError, type Frame } from '@/lib/api';

const MATERIALS = ['ACETATO', 'METAL', 'TR90', 'OUTRO'];

export function EditarArmacaoForm({
  frame,
  onSaved,
  onCancel,
}: {
  frame: Frame;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [brand, setBrand] = useState(frame.brand);
  const [model, setModel] = useState(frame.model ?? '');
  const [material, setMaterial] = useState(frame.material);
  const [color, setColor] = useState(frame.color ?? '');
  const [price, setPrice] = useState(frame.price ?? '');
  const [aro, setAro] = useState(frame.aro ?? '');
  const [ponte, setPonte] = useState(frame.ponte ?? '');
  const [diagonalMaior, setDiagonalMaior] = useState(frame.diagonalMaior ?? '');
  const [location, setLocation] = useState(frame.location ?? '');
  const [notes, setNotes] = useState(frame.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!brand.trim()) {
      setError('Informe a marca da armação.');
      return;
    }
    setSaving(true);
    try {
      await api.updateFrame(frame.id, {
        brand: brand.trim(),
        model: model.trim() || undefined,
        material,
        color: color.trim() || undefined,
        price: price === '' ? undefined : Number(price),
        aro: aro === '' ? undefined : Number(aro),
        ponte: ponte === '' ? undefined : Number(ponte),
        diagonalMaior: diagonalMaior === '' ? undefined : Number(diagonalMaior),
        location: location.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? 'Não foi possível salvar a armação.' : 'Erro inesperado.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card" style={{ marginBottom: 16 }} onSubmit={handleSubmit}>
      {error && <div className="auth-error">{error}</div>}
      <div className="card-title">
        <h3>Editar armação</h3>
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="edit-brand">Marca</label>
          <input id="edit-brand" required value={brand} onChange={(e) => setBrand(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="edit-model">Modelo</label>
          <input id="edit-model" value={model} onChange={(e) => setModel(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="edit-material">Material</label>
          <select id="edit-material" value={material} onChange={(e) => setMaterial(e.target.value)}>
            {MATERIALS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="edit-color">Cor</label>
          <input id="edit-color" value={color} onChange={(e) => setColor(e.target.value)} />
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
        <div className="field">
          <label htmlFor="edit-aro">Aro</label>
          <input id="edit-aro" type="number" step="0.1" value={aro} onChange={(e) => setAro(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="edit-ponte">Ponte</label>
          <input id="edit-ponte" type="number" step="0.1" value={ponte} onChange={(e) => setPonte(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="edit-diagonal">Diagonal maior</label>
          <input
            id="edit-diagonal"
            type="number"
            step="0.1"
            value={diagonalMaior}
            onChange={(e) => setDiagonalMaior(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="edit-location">Localização</label>
          <input id="edit-location" value={location} onChange={(e) => setLocation(e.target.value)} />
        </div>
        <div className="field" style={{ gridColumn: 'span 2' }}>
          <label htmlFor="edit-frame-notes">Observações</label>
          <input id="edit-frame-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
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
