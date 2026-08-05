'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { useMe } from '@/lib/me-context';

const MATERIALS = ['ACETATO', 'METAL', 'TR90', 'OUTRO'];

export default function NovaArmacaoPage() {
  const router = useRouter();
  const me = useMe();
  const units = me.memberships.map((m) => m.unit);

  const [unitId, setUnitId] = useState(units[0]?.id ?? '');
  const [code, setCode] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [material, setMaterial] = useState('ACETATO');
  const [color, setColor] = useState('');
  const [price, setPrice] = useState('');
  const [aro, setAro] = useState('');
  const [ponte, setPonte] = useState('');
  const [diagonalMaior, setDiagonalMaior] = useState('');
  const [location, setLocation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.createFrame({
        unitId,
        code,
        brand,
        model: model || undefined,
        material,
        color: color || undefined,
        price: price ? Number(price) : undefined,
        aro: aro ? Number(aro) : undefined,
        ponte: ponte ? Number(ponte) : undefined,
        diagonalMaior: diagonalMaior ? Number(diagonalMaior) : undefined,
        location: location || undefined,
      });
      router.push('/dashboard/armacoes');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'codigo_ja_cadastrado') {
        setError('Já existe uma armação com este código.');
      } else if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para cadastrar armações nesta unidade.');
      } else {
        setError('Não foi possível cadastrar a armação.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Nova armação</h1>
          <p>Cada armação é um item físico individual e rastreável</p>
        </div>
      </div>

      <form className="card" style={{ maxWidth: 720 }} onSubmit={handleSubmit}>
        {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}

        <div className="form-grid">
          {units.length > 1 && (
            <div className="field">
              <label htmlFor="unit">Unidade</label>
              <select id="unit" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="field">
            <label htmlFor="code">Código individual</label>
            <input id="code" required value={code} onChange={(e) => setCode(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="brand">Marca</label>
            <input id="brand" required value={brand} onChange={(e) => setBrand(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="model">Modelo</label>
            <input id="model" value={model} onChange={(e) => setModel(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="material">Material</label>
            <select id="material" value={material} onChange={(e) => setMaterial(e.target.value)}>
              {MATERIALS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="color">Cor</label>
            <input id="color" value={color} onChange={(e) => setColor(e.target.value)} />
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
          <div className="field" style={{ gridColumn: 'span 2' }}>
            <label htmlFor="location">Localização física</label>
            <input
              id="location"
              placeholder="Ex.: Vitrine 3, gaveta B"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
        </div>

        <div className="actions" style={{ marginLeft: 0, marginTop: 20 }}>
          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? 'Salvando...' : 'Salvar armação'}
          </button>
          <button className="btn btn-secondary" type="button" onClick={() => router.back()}>
            Cancelar
          </button>
        </div>
      </form>
    </>
  );
}
