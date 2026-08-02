'use client';

import { useEffect, useState } from 'react';
import { api, type Frame } from '@/lib/api';

export function NovaMedidaForm({ customerId, onCreated }: { customerId: string; onCreated: () => void }) {
  const [frames, setFrames] = useState<Frame[]>([]);
  const [frameId, setFrameId] = useState('');
  const [dnpOd, setDnpOd] = useState('');
  const [dnpOe, setDnpOe] = useState('');
  const [alturaOd, setAlturaOd] = useState('');
  const [alturaOe, setAlturaOe] = useState('');
  const [aro, setAro] = useState('');
  const [ponte, setPonte] = useState('');
  const [diagonalMaior, setDiagonalMaior] = useState('');
  const [distanciaVertice, setDistanciaVertice] = useState('');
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
      await api.createMeasurement(customerId, {
        frameId: frameId || undefined,
        dnpOd: dnpOd ? Number(dnpOd) : undefined,
        dnpOe: dnpOe ? Number(dnpOe) : undefined,
        alturaOd: alturaOd ? Number(alturaOd) : undefined,
        alturaOe: alturaOe ? Number(alturaOe) : undefined,
        aro: aro ? Number(aro) : undefined,
        ponte: ponte ? Number(ponte) : undefined,
        diagonalMaior: diagonalMaior ? Number(diagonalMaior) : undefined,
        distanciaVertice: distanciaVertice ? Number(distanciaVertice) : undefined,
      });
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
        <h3>Medidas de centragem</h3>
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
      </div>

      <div className="actions" style={{ marginLeft: 0, marginTop: 16 }}>
        <button className="btn btn-primary" type="submit" disabled={loading}>
          {loading ? 'Salvando...' : 'Salvar medidas'}
        </button>
      </div>
    </form>
  );
}
