'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api, ApiError, type Lens, type LensStock, type StockMovementRecord } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { useSetCrumb } from '@/lib/crumb-context';
import { EditarLenteForm } from './editar-lente-form';

const MOVEMENT_TYPES: { value: string; label: string }[] = [
  { value: 'ENTRADA', label: 'Entrada' },
  { value: 'SAIDA', label: 'Saída' },
  { value: 'AJUSTE', label: 'Ajuste' },
];

const MOVEMENT_LABELS: Record<string, string> = {
  ENTRADA: 'Entrada',
  SAIDA: 'Saída',
  AJUSTE: 'Ajuste',
};

export default function LenteDetailPage() {
  const params = useParams<{ id: string }>();
  const me = useMe();
  const units = me.memberships.map((m) => m.unit);

  const [lens, setLens] = useState<Lens | null>(null);
  const [stocks, setStocks] = useState<LensStock[]>([]);
  const [movements, setMovements] = useState<StockMovementRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [movementError, setMovementError] = useState<string | null>(null);
  const [labelError, setLabelError] = useState<string | null>(null);

  const [unitId, setUnitId] = useState(units[0]?.id ?? '');
  const [type, setType] = useState('ENTRADA');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);

  useSetCrumb(lens ? `${lens.manufacturer} ${lens.line}` : undefined);

  async function reload() {
    try {
      const { lens } = await api.getLens(params.id);
      setLens(lens);
      const { stocks, movements } = await api.getLensStock(params.id);
      setStocks(stocks);
      setMovements(movements);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 404 ? 'Lente não encontrada.' : 'Erro ao carregar.');
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function handlePrintLabel() {
    setLabelError(null);
    try {
      const blob = await api.generateLabelsPdf({ template: 'LENTE', ids: [params.id] });
      window.open(URL.createObjectURL(blob), '_blank');
    } catch {
      setLabelError('Não foi possível gerar a etiqueta.');
    }
  }

  async function handleMovement(event: React.FormEvent) {
    event.preventDefault();
    setMovementError(null);
    const qty = Number(quantity);
    if (!qty || qty <= 0) {
      setMovementError('Informe uma quantidade válida.');
      return;
    }
    setSaving(true);
    try {
      await api.addStockMovement(params.id, { unitId, type, quantity: qty, reason: reason || undefined });
      setQuantity('');
      setReason('');
      reload();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setMovementError('Você não tem permissão para movimentar estoque nesta unidade.');
      } else {
        setMovementError('Não foi possível registrar a movimentação.');
      }
    } finally {
      setSaving(false);
    }
  }

  if (error) return <div className="auth-error">{error}</div>;
  if (!lens) return null;

  const totalStock = stocks.reduce((sum, s) => sum + s.quantity, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>
            {lens.manufacturer} {lens.line}
          </h1>
          <p>{lens.design}</p>
        </div>
        <div className="actions">
          <span className="status ok">{totalStock} em estoque</span>
          <button className="btn btn-secondary" onClick={() => setShowEditForm((v) => !v)}>
            {showEditForm ? 'Cancelar edição' : 'Editar'}
          </button>
          <button className="btn btn-secondary" onClick={handlePrintLabel}>
            Imprimir etiqueta
          </button>
        </div>
      </div>

      {labelError && <div className="auth-error" style={{ marginBottom: 16 }}>{labelError}</div>}

      {showEditForm && (
        <EditarLenteForm
          lens={lens}
          onCancel={() => setShowEditForm(false)}
          onSaved={() => {
            setShowEditForm(false);
            reload();
          }}
        />
      )}

      <div className="grid grid-2">
        <div className="card">
          <div className="card-title">
            <h3>Ficha técnica</h3>
          </div>
          <div className="list-row">
            <span style={{ fontSize: 11 }}>Material</span>
            <span />
            <b style={{ fontSize: 11 }}>{lens.material ?? '—'}</b>
          </div>
          <div className="list-row">
            <span style={{ fontSize: 11 }}>Índice refrativo</span>
            <span />
            <b style={{ fontSize: 11 }}>{lens.refractiveIndex ? Number(lens.refractiveIndex).toFixed(2) : '—'}</b>
          </div>
          <div className="list-row">
            <span style={{ fontSize: 11 }}>Faixa esférica</span>
            <span />
            <b style={{ fontSize: 11 }}>
              {lens.rangeSphericalMin && lens.rangeSphericalMax
                ? `${Number(lens.rangeSphericalMin)} a ${Number(lens.rangeSphericalMax)}`
                : '—'}
            </b>
          </div>
          <div className="list-row">
            <span style={{ fontSize: 11 }}>Tratamentos</span>
            <span />
            <b style={{ fontSize: 11 }}>{lens.treatments.length > 0 ? lens.treatments.join(', ') : '—'}</b>
          </div>
          <div className="list-row">
            <span />
            <span style={{ fontSize: 11 }}>Preço de venda</span>
            <b style={{ fontSize: 11 }}>
              {lens.price
                ? Number(lens.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                : 'não definido'}
            </b>
          </div>
        </div>

        <div className="card">
          <div className="card-title">
            <h3>Estoque por unidade</h3>
          </div>
          {stocks.length === 0 ? (
            <div className="empty-state">Nenhum estoque registrado ainda.</div>
          ) : (
            stocks.map((s) => (
              <div className="list-row" key={s.id}>
                <span style={{ fontSize: 11 }}>{s.unit?.name ?? s.unitId}</span>
                <span />
                <b style={{ fontSize: 11 }}>{s.quantity} un.</b>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="grid grid-2" style={{ marginTop: 16 }}>
        <form className="card" onSubmit={handleMovement}>
          <div className="card-title">
            <h3>Movimentar estoque</h3>
          </div>
          {movementError && <div className="auth-error">{movementError}</div>}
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
              <label htmlFor="type">Tipo</label>
              <select id="type" value={type} onChange={(e) => setType(e.target.value)}>
                {MOVEMENT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="quantity">Quantidade</label>
              <input id="quantity" type="number" min="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div className="field" style={{ gridColumn: 'span 2' }}>
              <label htmlFor="reason">Motivo (opcional)</label>
              <input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
          </div>
          <div className="actions" style={{ marginLeft: 0, marginTop: 16 }}>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? 'Salvando...' : 'Registrar movimentação'}
            </button>
          </div>
        </form>

        <div className="card">
          <div className="card-title">
            <h3>Últimas movimentações</h3>
          </div>
          {movements.length === 0 ? (
            <div className="empty-state">Nenhuma movimentação registrada ainda.</div>
          ) : (
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Unidade</th>
                    <th>Tipo</th>
                    <th>Qtd</th>
                    <th>Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <td>{new Date(m.createdAt).toLocaleDateString('pt-BR')}</td>
                      <td>{m.unit?.name ?? m.unitId}</td>
                      <td>{MOVEMENT_LABELS[m.type] ?? m.type}</td>
                      <td>{m.quantity}</td>
                      <td>{m.reason ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
