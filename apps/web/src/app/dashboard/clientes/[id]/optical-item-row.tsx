'use client';

import type { Frame, Lens, Prescription } from '@/lib/api';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

export interface OpticalItemRow {
  description: string;
  frameId: string;
  lensId: string;
  quantity: string;
  unitPrice: string;
  discount: string;
  priceTouched: boolean;
  dnpOd: string;
  dnpOe: string;
  alturaOd: string;
  alturaOe: string;
  aro: string;
  ponte: string;
  diagonalMaior: string;
  distanciaVertice: string;
  anguloPantoscopico: string;
  measurementNotes: string;
}

export const emptyOpticalItem: OpticalItemRow = {
  description: '',
  frameId: '',
  lensId: '',
  quantity: '1',
  unitPrice: '',
  discount: '0',
  priceTouched: false,
  dnpOd: '',
  dnpOe: '',
  alturaOd: '',
  alturaOe: '',
  aro: '',
  ponte: '',
  diagonalMaior: '',
  distanciaVertice: '',
  anguloPantoscopico: '',
  measurementNotes: '',
};

function catalogPrice(frame?: Frame, lens?: Lens): number {
  return (frame?.price ? Number(frame.price) : 0) + (lens?.price ? Number(lens.price) : 0);
}

function prescriptionMismatch(lens: Lens, prescription: Prescription | null | undefined): string | null {
  if (!prescription) return null;
  const sphMin = lens.rangeSphericalMin ? Number(lens.rangeSphericalMin) : null;
  const sphMax = lens.rangeSphericalMax ? Number(lens.rangeSphericalMax) : null;
  const cylMin = lens.rangeCylinderMin ? Number(lens.rangeCylinderMin) : null;
  const cylMax = lens.rangeCylinderMax ? Number(lens.rangeCylinderMax) : null;

  const eyes: { label: string; spherical: string | null; cylinder: string | null }[] = [
    { label: 'OD', spherical: prescription.odSpherical, cylinder: prescription.odCylinder },
    { label: 'OE', spherical: prescription.oeSpherical, cylinder: prescription.oeCylinder },
  ];

  const issues: string[] = [];
  for (const eye of eyes) {
    if (eye.spherical != null && sphMin != null && sphMax != null) {
      const v = Number(eye.spherical);
      if (v < sphMin || v > sphMax) {
        issues.push(`${eye.label} esférico ${v.toFixed(2)} fora da faixa da lente (${sphMin.toFixed(2)} a ${sphMax.toFixed(2)})`);
      }
    }
    if (eye.cylinder != null && cylMin != null && cylMax != null) {
      const v = Number(eye.cylinder);
      if (v < cylMin || v > cylMax) {
        issues.push(`${eye.label} cilíndrico ${v.toFixed(2)} fora da faixa da lente (${cylMin.toFixed(2)} a ${cylMax.toFixed(2)})`);
      }
    }
  }
  return issues.length > 0 ? issues.join(' · ') : null;
}

export function OpticalItemRowFields({
  item,
  index,
  frames,
  lenses,
  prescription,
  onChange,
  onRemove,
  disableRemove,
}: {
  item: OpticalItemRow;
  index: number;
  frames: Frame[];
  lenses: Lens[];
  prescription?: Prescription | null;
  onChange: (index: number, next: Partial<OpticalItemRow>) => void;
  onRemove: (index: number) => void;
  disableRemove: boolean;
}) {
  const selectedFrame = frames.find((f) => f.id === item.frameId);
  const selectedLens = lenses.find((l) => l.id === item.lensId);
  const warning = selectedLens ? prescriptionMismatch(selectedLens, prescription) : null;

  function handleFrameChange(frameId: string) {
    const frame = frames.find((f) => f.id === frameId);
    const lens = lenses.find((l) => l.id === item.lensId);
    const next: Partial<OpticalItemRow> = { frameId };
    if (frame) {
      if (!item.aro) next.aro = frame.aro ?? '';
      if (!item.ponte) next.ponte = frame.ponte ?? '';
      if (!item.diagonalMaior) next.diagonalMaior = frame.diagonalMaior ?? '';
    }
    if (!item.priceTouched) {
      const price = catalogPrice(frame, lens);
      next.unitPrice = price > 0 ? String(price) : item.unitPrice;
    }
    onChange(index, next);
  }

  function handleLensChange(lensId: string) {
    const lens = lenses.find((l) => l.id === lensId);
    const frame = frames.find((f) => f.id === item.frameId);
    const next: Partial<OpticalItemRow> = { lensId };
    if (!item.priceTouched) {
      const price = catalogPrice(frame, lens);
      next.unitPrice = price > 0 ? String(price) : item.unitPrice;
    }
    onChange(index, next);
  }

  return (
    <div style={{ marginBottom: 8 }}>
      <div
        className="item-row-grid"
        style={{ '--item-cols': '1.4fr 1fr 1fr 0.6fr 0.8fr 0.8fr auto' } as React.CSSProperties}
      >
        <div className="field">
          <label>Descrição</label>
          <input required value={item.description} onChange={(e) => onChange(index, { description: e.target.value })} />
        </div>
        <div className="field">
          <label>Armação</label>
          <select value={item.frameId} onChange={(e) => handleFrameChange(e.target.value)}>
            <option value="">—</option>
            {frames.map((f) => (
              <option key={f.id} value={f.id}>
                {f.brand} {f.code}
                {f.price ? ` · ${Number(f.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}` : ''}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Lente</label>
          <select value={item.lensId} onChange={(e) => handleLensChange(e.target.value)}>
            <option value="">—</option>
            {lenses.map((l) => (
              <option key={l.id} value={l.id}>
                {l.manufacturer} {l.line}
                {l.price ? ` · ${Number(l.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}` : ''}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Qtd</label>
          <input
            type="number"
            min="1"
            value={item.quantity}
            onChange={(e) => onChange(index, { quantity: e.target.value })}
          />
        </div>
        <div className="field">
          <label>Preço</label>
          <input
            type="number"
            step="0.01"
            required
            value={item.unitPrice}
            onChange={(e) => onChange(index, { unitPrice: e.target.value, priceTouched: true })}
          />
        </div>
        <div className="field">
          <label>Desconto</label>
          <input
            type="number"
            step="0.01"
            value={item.discount}
            onChange={(e) => onChange(index, { discount: e.target.value })}
          />
        </div>
        <button type="button" className="btn-link" style={{ height: 40 }} onClick={() => onRemove(index)} disabled={disableRemove}>
          <OptiCoreIcon name="remove" size={14} aria-hidden="true" /> remover
        </button>
      </div>

      <div className="card" style={{ marginTop: 8, padding: 12, boxShadow: 'none' }}>
        <b style={{ fontSize: 12 }}>{'Medidas desta arma\u00e7\u00e3o'}</b>
        <div className="form-grid" style={{ marginTop: 8 }}>
          <div className="field"><label>DNP OD</label><input type="number" step="0.1" value={item.dnpOd} onChange={(e) => onChange(index, { dnpOd: e.target.value })} /></div>
          <div className="field"><label>DNP OE</label><input type="number" step="0.1" value={item.dnpOe} onChange={(e) => onChange(index, { dnpOe: e.target.value })} /></div>
          <div className="field"><label>Altura OD</label><input type="number" step="0.1" value={item.alturaOd} onChange={(e) => onChange(index, { alturaOd: e.target.value })} /></div>
          <div className="field"><label>Altura OE</label><input type="number" step="0.1" value={item.alturaOe} onChange={(e) => onChange(index, { alturaOe: e.target.value })} /></div>
          <div className="field"><label>Aro</label><input type="number" step="0.1" value={item.aro} onChange={(e) => onChange(index, { aro: e.target.value })} /></div>
          <div className="field"><label>Ponte</label><input type="number" step="0.1" value={item.ponte} onChange={(e) => onChange(index, { ponte: e.target.value })} /></div>
          <div className="field"><label>Diagonal</label><input type="number" step="0.1" value={item.diagonalMaior} onChange={(e) => onChange(index, { diagonalMaior: e.target.value })} /></div>
          <div className="field"><label>{'Dist\u00e2ncia v\u00e9rtice'}</label><input type="number" step="0.1" value={item.distanciaVertice} onChange={(e) => onChange(index, { distanciaVertice: e.target.value })} /></div>
          <div className="field"><label>{'\u00c2ngulo pantosc\u00f3pico'}</label><input type="number" step="0.1" value={item.anguloPantoscopico} onChange={(e) => onChange(index, { anguloPantoscopico: e.target.value })} /></div>
        </div>
        <div className="field" style={{ marginTop: 8 }}><label>Notas das medidas</label><textarea value={item.measurementNotes} onChange={(e) => onChange(index, { measurementNotes: e.target.value })} /></div>
      </div>
      {selectedLens && (
        <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4, paddingLeft: 2 }}>
          Índice {selectedLens.refractiveIndex ? Number(selectedLens.refractiveIndex).toFixed(2) : '—'}
          {' · '}
          Tratamentos: {selectedLens.treatments.length > 0 ? selectedLens.treatments.join(', ') : 'nenhum'}
          {' · '}
          Faixa esférica:{' '}
          {selectedLens.rangeSphericalMin && selectedLens.rangeSphericalMax
            ? `${Number(selectedLens.rangeSphericalMin)} a ${Number(selectedLens.rangeSphericalMax)}`
            : '—'}
          {selectedLens.rangeCylinderMin && selectedLens.rangeCylinderMax && (
            <>
              {' · '}cilíndrica: {Number(selectedLens.rangeCylinderMin)} a {Number(selectedLens.rangeCylinderMax)}
            </>
          )}
          {warning && (
            <div className="status attention" style={{ display: 'inline-block', marginTop: 6 }}>
              ⚠ {warning} — confira antes de finalizar
            </div>
          )}
        </div>
      )}
    </div>
  );
}
