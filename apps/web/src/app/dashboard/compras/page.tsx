'use client';

import { useEffect, useState } from 'react';
import { api, ApiError, type Lens, type PurchaseOrder } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { EmptyState } from '@/lib/brand/EmptyState';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  RASCUNHO: { label: 'Rascunho', className: 'info' },
  ENVIADO: { label: 'Enviado', className: 'attention' },
  RECEBIDO: { label: 'Recebido', className: 'ok' },
  CANCELADO: { label: 'Cancelado', className: 'critical' },
};

interface ItemRow {
  lensId: string;
  quantity: string;
  unitCost: string;
}

const emptyItem: ItemRow = { lensId: '', quantity: '1', unitCost: '' };

export default function ComprasPage() {
  const me = useMe();
  const units = me.memberships.map((m) => m.unit);

  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [lenses, setLenses] = useState<Lens[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);

  const [unitId, setUnitId] = useState(units[0]?.id ?? '');
  const [supplierName, setSupplierName] = useState('');
  const [items, setItems] = useState<ItemRow[]>([{ ...emptyItem }]);
  const [saving, setSaving] = useState(false);

  async function reload() {
    try {
      const { purchaseOrders } = await api.listPurchaseOrders();
      setOrders(purchaseOrders);
    } catch {
      setError('Não foi possível carregar os pedidos de compra.');
    }
  }

  useEffect(() => {
    reload();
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

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await api.createPurchaseOrder({
        unitId,
        supplierName,
        items: items
          .filter((i) => i.lensId)
          .map((i) => ({
            lensId: i.lensId,
            quantity: Number(i.quantity) || 1,
            unitCost: Number(i.unitCost) || 0,
          })),
      });
      setShowNew(false);
      setSupplierName('');
      setItems([{ ...emptyItem }]);
      reload();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para criar pedidos de compra nesta unidade.');
      } else {
        setError('Não foi possível criar o pedido de compra.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(id: string, status: string) {
    setError(null);
    try {
      await api.updatePurchaseOrderStatus(id, status);
      reload();
    } catch {
      setError('Não foi possível atualizar o status do pedido.');
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Compras</h1>
          <p>Pedidos de compra a fornecedores e recebimento de estoque</p>
        </div>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => setShowNew((v) => !v)}>
            {showNew ? (
              'Cancelar'
            ) : (
              <>
                <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Novo pedido
              </>
            )}
          </button>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      {showNew && (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={handleCreate}>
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
            <div className="field" style={{ gridColumn: 'span 2' }}>
              <label htmlFor="supplier">Fornecedor</label>
              <input
                id="supplier"
                required
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
              />
            </div>
          </div>

          <div className="card-title" style={{ marginTop: 16 }}>
            <h3>Itens do pedido</h3>
          </div>

          {items.map((item, index) => (
            <div
              key={index}
              className="item-row-grid"
              style={{ '--item-cols': '2fr 1fr 1fr auto', marginBottom: 8 } as React.CSSProperties}
            >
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
                <label>Custo unit.</label>
                <input
                  type="number"
                  step="0.01"
                  value={item.unitCost}
                  onChange={(e) => updateItem(index, { unitCost: e.target.value })}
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

          <div className="actions" style={{ marginLeft: 0, marginTop: 16 }}>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar pedido'}
            </button>
          </div>
        </form>
      )}

      {orders.length === 0 ? (
        <div className="card">
          <EmptyState
            illustration="empty-stock"
            title="Nenhum pedido de compra registrado ainda"
            description="Registre um pedido para fornecedores e receba o estoque de lentes."
            action={
              <button className="btn btn-secondary" style={{ width: 'auto' }} onClick={() => setShowNew(true)}>
                <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Novo pedido
              </button>
            }
          />
        </div>
      ) : (
        <div className="card table-card">
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Fornecedor</th>
                  <th>Itens</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((po) => {
                  const statusInfo = STATUS_LABEL[po.status] ?? { label: po.status, className: 'info' };
                  return (
                    <tr key={po.id}>
                      <td>{new Date(po.createdAt).toLocaleDateString('pt-BR')}</td>
                      <td>{po.supplier?.name ?? '—'}</td>
                      <td>{po.items.length} item(ns)</td>
                      <td>
                        <span className={`status ${statusInfo.className}`}>{statusInfo.label}</span>
                      </td>
                      <td>
                        {po.status === 'RASCUNHO' && (
                          <>
                            <button className="btn-link" onClick={() => handleStatusChange(po.id, 'ENVIADO')}>
                              enviar
                            </button>{' '}
                            <button className="btn-link" onClick={() => handleStatusChange(po.id, 'CANCELADO')}>
                              cancelar
                            </button>
                          </>
                        )}
                        {po.status === 'ENVIADO' && (
                          <>
                            <button className="btn-link" onClick={() => handleStatusChange(po.id, 'RECEBIDO')}>
                              receber
                            </button>{' '}
                            <button className="btn-link" onClick={() => handleStatusChange(po.id, 'CANCELADO')}>
                              cancelar
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
