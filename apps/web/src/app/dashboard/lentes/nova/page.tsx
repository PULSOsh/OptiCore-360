'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';

const DESIGNS = ['MONOFOCAL', 'BIFOCAL', 'MULTIFOCAL', 'OCUPACIONAL'];
const TREATMENT_OPTIONS = ['Antirreflexo', 'Fotossensível', 'Filtro azul', 'Endurecido', 'Hidrofóbico'];

export default function NovaLentePage() {
  const router = useRouter();
  const [manufacturer, setManufacturer] = useState('');
  const [line, setLine] = useState('');
  const [design, setDesign] = useState('MONOFOCAL');
  const [material, setMaterial] = useState('');
  const [price, setPrice] = useState('');
  const [refractiveIndex, setRefractiveIndex] = useState('');
  const [treatments, setTreatments] = useState<string[]>([]);
  const [rangeSphericalMin, setRangeSphericalMin] = useState('');
  const [rangeSphericalMax, setRangeSphericalMax] = useState('');
  const [rangeCylinderMin, setRangeCylinderMin] = useState('');
  const [rangeCylinderMax, setRangeCylinderMax] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function toggleTreatment(t: string) {
    setTreatments((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.createLens({
        manufacturer,
        line,
        design,
        material: material || undefined,
        price: price ? Number(price) : undefined,
        refractiveIndex: refractiveIndex ? Number(refractiveIndex) : undefined,
        treatments,
        rangeSphericalMin: rangeSphericalMin ? Number(rangeSphericalMin) : undefined,
        rangeSphericalMax: rangeSphericalMax ? Number(rangeSphericalMax) : undefined,
        rangeCylinderMin: rangeCylinderMin ? Number(rangeCylinderMin) : undefined,
        rangeCylinderMax: rangeCylinderMax ? Number(rangeCylinderMax) : undefined,
      });
      router.push('/dashboard/lentes');
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para cadastrar lentes.');
      } else {
        setError('Não foi possível cadastrar a lente.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Nova lente</h1>
          <p>Fabricante, linha, desenho, material, índice, tratamentos e faixa de fabricação</p>
        </div>
      </div>

      <form className="card" style={{ maxWidth: 720 }} onSubmit={handleSubmit}>
        {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}

        <div className="form-grid">
          <div className="field">
            <label htmlFor="manufacturer">Fabricante</label>
            <input id="manufacturer" required value={manufacturer} onChange={(e) => setManufacturer(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="line">Linha</label>
            <input id="line" required value={line} onChange={(e) => setLine(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="design">Desenho</label>
            <select id="design" value={design} onChange={(e) => setDesign(e.target.value)}>
              {DESIGNS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="material">Material</label>
            <input
              id="material"
              placeholder="CR-39, policarbonato..."
              value={material}
              onChange={(e) => setMaterial(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="index">Índice de refração</label>
            <input
              id="index"
              type="number"
              step="0.01"
              placeholder="1.50"
              value={refractiveIndex}
              onChange={(e) => setRefractiveIndex(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="price">Preço de venda (R$)</label>
            <input
              id="price"
              type="number"
              step="0.01"
              min="0"
              placeholder="0,00"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </div>
        </div>

        <div className="section-title" style={{ marginTop: 20 }}>
          Faixa de fabricação
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="sphMin">Esférico mínimo</label>
            <input
              id="sphMin"
              type="number"
              step="0.25"
              value={rangeSphericalMin}
              onChange={(e) => setRangeSphericalMin(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="sphMax">Esférico máximo</label>
            <input
              id="sphMax"
              type="number"
              step="0.25"
              value={rangeSphericalMax}
              onChange={(e) => setRangeSphericalMax(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="cylMin">Cilíndrico mínimo</label>
            <input
              id="cylMin"
              type="number"
              step="0.25"
              value={rangeCylinderMin}
              onChange={(e) => setRangeCylinderMin(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="cylMax">Cilíndrico máximo</label>
            <input
              id="cylMax"
              type="number"
              step="0.25"
              value={rangeCylinderMax}
              onChange={(e) => setRangeCylinderMax(e.target.value)}
            />
          </div>
        </div>

        <div className="section-title" style={{ marginTop: 20 }}>
          Tratamentos
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {TREATMENT_OPTIONS.map((t) => (
            <span
              key={t}
              className={`chip ${treatments.includes(t) ? 'active' : ''}`}
              onClick={() => toggleTreatment(t)}
            >
              {t}
            </span>
          ))}
        </div>

        <div className="actions" style={{ marginLeft: 0, marginTop: 20 }}>
          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? 'Salvando...' : 'Salvar lente'}
          </button>
          <button className="btn btn-secondary" type="button" onClick={() => router.back()}>
            Cancelar
          </button>
        </div>
      </form>
    </>
  );
}
