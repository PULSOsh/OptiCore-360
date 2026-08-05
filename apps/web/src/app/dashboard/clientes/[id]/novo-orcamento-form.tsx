'use client';

import { useEffect, useState } from 'react';
import { api, type Frame, type Lens, type Prescription, type CreateBudgetItemInput } from '@/lib/api';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';
import { OpticalItemRowFields, emptyOpticalItem, type OpticalItemRow } from './optical-item-row';

type ItemRow = OpticalItemRow;

const emptyItem = emptyOpticalItem;

export function NovoOrcamentoForm({
  customerId,
  prescriptionId,
  prescriptions,
  onCreated,
}: {
  customerId: string;
  prescriptionId?: string;
  prescriptions?: Prescription[];
  onCreated: () => void;
}) {
  const activePrescription = prescriptions?.find((p) => p.id === prescriptionId) ?? prescriptions?.[0] ?? null;
  const [frames, setFrames] = useState<Frame[]>([]);
  const [lenses, setLenses] = useState<Lens[]>([]);
  const [items, setItems] = useState<ItemRow[]>([{ ...emptyItem }]);
  const [validUntil, setValidUntil] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.listFrames().then((r) => setFrames(r.frames)).catch(() => setFrames([]));
    api.listLenses().then((r) => setLenses(r.lenses)).catch(() => setLenses([]));
  }, []);

  function updateItem(index: number, next: Partial<ItemRow>) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...next } : item)));
  }

  function addItem() {
    setItems((prev) => [...prev, { ...emptyItem }]);
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  const total = items.reduce((sum, item) => {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.unitPrice) || 0;
    const discount = Number(item.discount) || 0;
    return sum + qty * price - discount;
  }, 0);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const payloadItems: CreateBudgetItemInput[] = items.map((item) => ({
        description: item.description,
        frameId: item.frameId || undefined,
        lensId: item.lensId || undefined,
        quantity: Number(item.quantity) || 1,
        unitPrice: Number(item.unitPrice) || 0,
        discount: Number(item.discount) || 0,
      }));

      await api.createBudget(customerId, {
        prescriptionId,
        validUntil: validUntil ? new Date(validUntil).toISOString() : undefined,
        items: payloadItems,
      });
      onCreated();
    } catch {
      setError('Não foi possível salvar o orçamento. Verifique os itens informados.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="card" style={{ marginBottom: 16 }} onSubmit={handleSubmit}>
      {error && <div className="auth-error">{error}</div>}

      <div className="card-title">
        <h3>Itens do orçamento</h3>
      </div>

      {items.map((item, index) => (
        <OpticalItemRowFields
          key={index}
          item={item}
          index={index}
          frames={frames}
          lenses={lenses}
          prescription={activePrescription}
          onChange={updateItem}
          onRemove={removeItem}
          disableRemove={items.length === 1}
        />
      ))}

      <button type="button" className="btn btn-secondary" onClick={addItem} style={{ marginTop: 8 }}>
        <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Adicionar item
      </button>

      <div className="form-grid" style={{ marginTop: 16 }}>
        <div className="field">
          <label htmlFor="validUntil">Válido até</label>
          <input id="validUntil" type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
        <span>
          Total: <b style={{ fontSize: 18 }}>{total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</b>
        </span>
        <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: 'auto' }}>
          {loading ? 'Salvando...' : 'Salvar orçamento'}
        </button>
      </div>
    </form>
  );
}
