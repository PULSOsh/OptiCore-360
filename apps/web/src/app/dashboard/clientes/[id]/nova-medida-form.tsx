'use client';

import { useEffect, useState } from 'react';
import { api, type Frame, type Measurement } from '@/lib/api';

export function NovaMedidaForm({
  customerId,
  measurement,
  onCreated,
  onCancel,
}: {
  customerId: string;
  measurement?: Measurement;
  onCreated: () => void;
  onCancel?: () => void;
}) {
  const editing = Boolean(measurement);
  const [frames, setFrames] = useState<Frame[]>([]);
  const [frameId, setFrameId] = useState(() => measurement?.frameId ?? '');
  const [dnpOd, setDnpOd] = useState(() => measurement?.dnpOd ?? '');
  const [dnpOe, setDnpOe] = useState(() => measurement?.dnpOe ?? '');
  const [dnpBinocular, setDnpBinocular] = useState(() => measurement?.dnpBinocular ?? '');
  const [alturaOd, setAlturaOd] = useState(() => measurement?.alturaOd ?? '');
  const [alturaOe, setAlturaOe] = useState(() => measurement?.alturaOe ?? '');
  const [aro, setAro] = useState(() => measurement?.aro ?? '');
  const [ponte, setPonte] = useState(() => measurement?.ponte ?? '');
  const [diagonalMaior, setDiagonalMaior] = useState(() => measurement?.diagonalMaior ?? '');
  const [distanciaVertice, setDistanciaVertice] = useState(() => measurement?.distanciaVertice ?? '');
  const [anguloPantoscopico, setAnguloPantoscopico] = useState(() => measurement?.anguloPantoscopico ?? '');
  const [notes, setNotes] = useState(() => measurement?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api
      .listFrames()
      .then((r) => setFrames(r.frames))
      .catch(() => setFrames([]));
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const input = {
        frameId: frameId || undefined,
        dnpOd: dnpOd ? Number(dnpOd) : undefined,
        dnpOe: dnpOe ? Number(dnpOe) : undefined,
        dnpBinocular: dnpBinocular ? Number(dnpBinocular) : undefined,
        alturaOd: alturaOd ? Number(alturaOd) : undefined,
        alturaOe: alturaOe ? Number(alturaOe) : undefined,
        aro: aro ? Number(aro) : undefined,
        ponte: ponte ? Number(ponte) : undefined,
        diagonalMaior: diagonalMaior ? Number(diagonalMaior) : undefined,
        distanciaVertice: distanciaVertice ? Number(distanciaVertice) : undefined,
        anguloPantoscopico: anguloPantoscopico ? Number(anguloPantoscopico) : undefined,
        notes: notes || undefined,
      };
      if (measurement) {
        await api.updateMeasurement(measurement.id, input);
      } else {
        await api.createMeasurement(customerId, input);
      }
      onCreated();
    } catch {
      setError('Não foi possível salvar as medidas.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="card" style={{ marginBottom: 16 }} onSubmit={handleSubmit}>
      {error && <div className="auth-error">{error}</div>}

      <div className="card-title">
        <h3>{editing ? 'Editar medidas de centragem' : 'Medidas de centragem'}</h3>
      </div>

      <div className="form-grid">
        <div className="field">
          <label htmlFor="frame">Armação de referência</label>
          <select id="frame" value={frameId} onChange={(e) => setFrameId(e.target.value)}>
            <option value="">Sem armação selecionada</option>
            {frames.map((f) => (
              <option key={f.id} value={f.id}>
                {f.brand} • {f.code}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="dnpOd">DNP monocular OD (mm)</label>
          <input id="dnpOd" type="number" step="0.5" value={dnpOd} onChange={(e) => setDnpOd(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="dnpOe">DNP monocular OE (mm)</label>
          <input id="dnpOe" type="number" step="0.5" value={dnpOe} onChange={(e) => setDnpOe(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="dnpBinocular">DNP binocular (mm)</label>
          <input id="dnpBinocular" type="number" step="0.5" value={dnpBinocular} onChange={(e) => setDnpBinocular(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="alturaOd">Altura OD (mm)</label>
          <input id="alturaOd" type="number" step="0.5" value={alturaOd} onChange={(e) => setAlturaOd(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="alturaOe">Altura OE (mm)</label>
          <input id="alturaOe" type="number" step="0.5" value={alturaOe} onChange={(e) => setAlturaOe(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="aro">Aro (mm)</label>
          <input id="aro" type="number" step="0.5" value={aro} onChange={(e) => setAro(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="ponte">Ponte (mm)</label>
          <input id="ponte" type="number" step="0.5" value={ponte} onChange={(e) => setPonte(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="diagonal">Diagonal maior (mm)</label>
          <input
            id="diagonal"
            type="number"
            step="0.5"
            value={diagonalMaior}
            onChange={(e) => setDiagonalMaior(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="vertice">Distância vértice (mm)</label>
          <input
            id="vertice"
            type="number"
            step="0.5"
            value={distanciaVertice}
            onChange={(e) => setDistanciaVertice(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="anguloPantoscopico">Ângulo pantoscópico (°)</label>
          <input id="anguloPantoscopico" type="number" step="0.5" value={anguloPantoscopico} onChange={(e) => setAnguloPantoscopico(e.target.value)} />
        </div>
      </div>

      <div className="field" style={{ marginTop: 16 }}>
        <label htmlFor="measurement-notes">Observações das medidas</label>
        <textarea id="measurement-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>

      <div className="actions" style={{ marginLeft: 0, marginTop: 16 }}>
        {onCancel && (
          <button className="btn btn-secondary" type="button" onClick={onCancel}>
            Cancelar
          </button>
        )}
        <button className="btn btn-primary" type="submit" disabled={loading}>
          {loading ? 'Salvando...' : editing ? 'Salvar alterações' : 'Salvar medidas'}
        </button>
      </div>
    </form>
  );
}
