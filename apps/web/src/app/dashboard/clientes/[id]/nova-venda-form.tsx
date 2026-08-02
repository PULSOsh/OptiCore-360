'use client';

import { useEffect, useState } from 'react';
import { api, ApiError, type Frame, type Lens, type CreateSaleItemInput } from '@/lib/api';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

interface ItemRow {
  description: string;
  frameId: string;
  lensId: string;
  quantity: string;
  unitPrice: string;
  discount: string;
}

const emptyItem: ItemRow = { description: '', frameId: '', lensId: '', quantity: '1', unitPrice: '', discount: '0' };

const PAYMENT_METHODS: { value: string; label: string }[] = [
  { value: 'DINHEIRO', label: 'Dinheiro' },
  { value: 'CARTAO_CREDITO', label: 'Cartão de crédito' },
  { value: 'CARTAO_DEBITO', label: 'Cartão de débito' },
  { value: 'PIX', label: 'Pix' },
  { value: 'CREDIARIO', label: 'Crediário' },
  { value: 'BOLETO', label: 'Boleto' },
];

export function NovaVendaForm({ customerId, onCreated }: { customerId: string; onCreated: () => void }) {
  const [frames, setFrames] = useState<Frame[]>([]);
  const [lenses, setLenses] = useState<Lens[]>([]);
  const [items, setItems] = useState<ItemRow[]>([{ ...emptyItem }]);
  const [paymentMethod, setPaymentMethod] = useState('DINHEIRO');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [dueDate, setDueDate] = useState('');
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
      const payloadItems: CreateSaleItemInput[] = items.map((item) => ({
        description: item.description,
        frameId: item.frameId || undefined,
        lensId: item.lensId || undefined,
        quantity: Number(item.quantity) || 1,
        unitPrice: Number(item.unitPrice) || 0,
        discount: Number(item.discount) || 0,
      }));

      const amount = Number(paymentAmount);
      const payments =
        amount > 0 ? [{ method: paymentMethod, amount }] : [];

      await api.createDirectSale(customerId, {
        items: payloadItems,
        payments,
        couponCode: couponCode.trim() || undefined,
        dueDate: paymentMethod === 'CREDIARIO' && dueDate ? new Date(dueDate).toISOString() : undefined,
      });
      onCreated();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'cupom_invalido') {
        setError('Cupom inválido para esta unidade.');
      } else if (err instanceof ApiError && err.code === 'cupom_expirado') {
        setError('Cupom expirado.');
      } else if (err instanceof ApiError && err.code === 'cupom_esgotado') {
        setError('Cupom já atingiu o limite de usos.');
      } else if (err instanceof ApiError && err.code === 'cupom_ainda_nao_valido') {
        setError('Cupom ainda não está válido.');
      } else if (err instanceof ApiError && err.code === 'cliente_bloqueado') {
        setError('Este cliente está bloqueado para novas compras no crediário.');
      } else if (err instanceof ApiError && err.code === 'limite_credito_excedido') {
        setError('Esta venda excede o limite de crediário disponível para o cliente.');
      } else {
        setError('Não foi possível registrar a venda. Verifique os itens informados.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="card" style={{ marginBottom: 16 }} onSubmit={handleSubmit}>
      {error && <div className="auth-error">{error}</div>}

      <div className="card-title">
        <h3>Venda direta (PDV)</h3>
      </div>

      {items.map((item, index) => (
        <div
          key={index}
          className="item-row-grid"
          style={
            {
              '--item-cols': '1.4fr 1fr 1fr 0.6fr 0.8fr 0.8fr auto',
              marginBottom: 8,
            } as React.CSSProperties
          }
        >
          <div className="field">
            <label>Descrição</label>
            <input
              required
              value={item.description}
              onChange={(e) => updateItem(index, { description: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Armação</label>
            <select value={item.frameId} onChange={(e) => updateItem(index, { frameId: e.target.value })}>
              <option value="">—</option>
              {frames.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.brand} {f.code}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Lente</label>
            <select value={item.lensId} onChange={(e) => updateItem(index, { lensId: e.target.value })}>
              <option value="">—</option>
              {lenses.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.manufacturer} {l.line}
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
              onChange={(e) => updateItem(index, { quantity: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Preço</label>
            <input
              type="number"
              step="0.01"
              required
              value={item.unitPrice}
              onChange={(e) => updateItem(index, { unitPrice: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Desconto</label>
            <input
              type="number"
              step="0.01"
              value={item.discount}
              onChange={(e) => updateItem(index, { discount: e.target.value })}
            />
          </div>
          <button
            type="button"
            className="btn-link"
            style={{ height: 40 }}
            onClick={() => removeItem(index)}
            disabled={items.length === 1}
          >
            <OptiCoreIcon name="remove" size={14} aria-hidden="true" /> remover
          </button>
        </div>
      ))}

      <button type="button" className="btn btn-secondary" onClick={addItem} style={{ marginTop: 8 }}>
        <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Adicionar item
      </button>

      <div className="card-title" style={{ marginTop: 20 }}>
        <h3>Pagamento (opcional na abertura)</h3>
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="method">Forma de pagamento</label>
          <select id="method" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="amount">Valor pago agora</label>
          <input
            id="amount"
            type="number"
            step="0.01"
            value={paymentAmount}
            onChange={(e) => setPaymentAmount(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="coupon">Cupom (opcional)</label>
          <input
            id="coupon"
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
            placeholder="BEMVINDO10"
          />
        </div>
        {paymentMethod === 'CREDIARIO' && (
          <div className="field">
            <label htmlFor="dueDate">Vencimento do crediário</label>
            <input id="dueDate" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
        <span>
          Total: <b style={{ fontSize: 18 }}>{total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</b>
        </span>
        <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: 'auto' }}>
          {loading ? 'Salvando...' : 'Registrar venda'}
        </button>
      </div>
    </form>
  );
}
