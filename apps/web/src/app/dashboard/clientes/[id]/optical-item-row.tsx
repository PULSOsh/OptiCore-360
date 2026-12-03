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
}

export const emptyOpticalItem: OpticalItemRow = {
  description: '',
  frameId: '',
  lensId: '',
  quantity: '1',
  unitPrice: '',
  discount: '0',
  priceTouched: false,
};

function lensIndex(lens: Lens): string {
  return lens.refractiveIndex ? Number(lens.refractiveIndex).toFixed(2) : 'Sem índice';
}

function lensOptionLabel(lens: Lens): string {
  return `Índice ${lensIndex(lens)}${lens.material?.trim() ? ` · ${lens.material.trim()}` : ''}`;
}

function sortLenses(a: Lens, b: Lens): number {
  const nameCompare = `${a.manufacturer} ${a.line}`.localeCompare(`${b.manufacturer} ${b.line}`, 'pt-BR');
  if (nameCompare !== 0) return nameCompare;
  return (Number(a.refractiveIndex) || 0) - (Number(b.refractiveIndex) || 0);
}

function lensGroupLabel(lens: Lens): string {
  return `${lens.manufacturer} ${lens.line}`.trim() || 'Lente sem identificação';
}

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
  const orderedLenses = [...lenses].sort(sortLenses);
  const lensGroups = orderedLenses.reduce<{ key: string; label: string; lenses: Lens[] }[]>((groups, lens) => {
    const label = lensGroupLabel(lens);
    const current = groups.find((group) => group.label === label);
    if (current) {
      current.lenses.push(lens);
    } else {
      groups.push({ key: lens.id, label, lenses: [lens] });
    }
    return groups;
  }, []);

  function handleFrameChange(frameId: string) {
    const frame = frames.find((f) => f.id === frameId);
    const lens = lenses.find((l) => l.id === item.lensId);
    const next: Partial<OpticalItemRow> = { frameId };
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
        <div className="field lens-picker">
          <label htmlFor={`lens-${index}`}>Lente</label>
          <select
            id={`lens-${index}`}
            value={item.lensId}
            aria-label={`Escolher lente e índice do item ${index + 1}`}
            onChange={(e) => handleLensChange(e.target.value)}
          >
            <option value="">—</option>
            {lensGroups.map((group) => (
              <optgroup key={group.key} label={group.label}>
                {group.lenses.map((l) => (
                  <option key={l.id} value={l.id}>
                    {lensOptionLabel(l)}
                  </option>
                ))}
              </optgroup>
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

      {selectedLens && (
        <div aria-live="polite">
          <div className="lens-selection-summary">
            <OptiCoreIcon name="lens" size={16} aria-hidden="true" />
            <strong>{lensGroupLabel(selectedLens)}</strong>
            <span className="lens-index-badge">Índice {lensIndex(selectedLens)}</span>
          </div>
          {warning && (
            <div className="lens-selection-warning" role="alert">
              <OptiCoreIcon name="warning" size={14} aria-hidden="true" />
              <span>{warning} — confira antes de finalizar.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
