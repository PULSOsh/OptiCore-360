'use client';

import { useState } from 'react';
import { api, ApiError } from '@/lib/api';

interface PriceRow {
  label: string;
  price: string;
}

const emptyRow: PriceRow = { label: '', price: '' };

export default function EtiquetasPage() {
  const [rows, setRows] = useState<PriceRow[]>([{ ...emptyRow }]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function updateRow(index: number, next: Partial<PriceRow>) {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...next } : row)));
  }

  function addRow() {
    setRows((prev) => [...prev, { ...emptyRow }]);
  }

  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleGenerate(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const items = rows
      .filter((r) => r.label.trim())
      .map((r) => ({ label: r.label.trim(), price: Number(r.price) || 0 }));
    if (items.length === 0) {
      setError('Adicione ao menos um item com nome.');
      return;
    }
    setLoading(true);
    try {
      const blob = await api.generateLabelsPdf({ template: 'PRECO', items });
      window.open(URL.createObjectURL(blob), '_blank');
    } catch (err) {
      setError(err instanceof ApiError ? 'Não foi possível gerar as etiquetas.' : 'Erro inesperado.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Etiquetas</h1>
          <p>
            Etiquetas de armação e lente ficam nas respectivas páginas de detalhe (com código de barras/QR). Aqui você
            gera etiquetas de preço avulsas para vitrine/promoção.
          </p>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      <form className="card" style={{ maxWidth: 640 }} onSubmit={handleGenerate}>
        <div className="card-title">
          <h3>Etiquetas de preço</h3>
        </div>
        {rows.map((row, index) => (
          <div
            key={index}
            className="item-row-grid"
            style={{ '--item-cols': '2fr 1fr auto', marginBottom: 8 } as React.CSSProperties}
          >
            <div className="field">
              <label>Nome/descrição</label>
              <input value={row.label} onChange={(e) => updateRow(index, { label: e.target.value })} />
            </div>
            <div className="field">
              <label>Preço</label>
              <input
                type="number"
                step="0.01"
                value={row.price}
                onChange={(e) => updateRow(index, { price: e.target.value })}
              />
            </div>
            <button
              type="button"
              className="btn-link"
              style={{ height: 40 }}
              onClick={() => removeRow(index)}
              disabled={rows.length === 1}
            >
              remover
            </button>
          </div>
        ))}
        <button type="button" className="btn btn-secondary" onClick={addRow} style={{ marginTop: 8 }}>
          + adicionar etiqueta
        </button>
        <div className="actions" style={{ marginLeft: 0, marginTop: 16 }}>
          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? 'Gerando PDF...' : 'Gerar etiquetas'}
          </button>
        </div>
      </form>
    </>
  );
}
