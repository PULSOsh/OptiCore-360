'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError, type Customer, type CreateSaleItemInput } from '@/lib/api';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';
import { useMe } from '@/lib/me-context';
import { GlassesBlueprint, GLASSES_PART_LABELS, type GlassesPart } from '../glasses-blueprint';

interface ItemRow {
  description: string;
  quantity: string;
  unitPrice: string;
  discount: string;
}

const emptyItem: ItemRow = { description: '', quantity: '1', unitPrice: '', discount: '0' };

const PAYMENT_METHODS: { value: string; label: string }[] = [
  { value: 'DINHEIRO', label: 'Dinheiro' },
  { value: 'CARTAO_CREDITO', label: 'Cartão de crédito' },
  { value: 'CARTAO_DEBITO', label: 'Cartão de débito' },
  { value: 'PIX', label: 'Pix' },
  { value: 'CREDIARIO', label: 'Crediário' },
  { value: 'BOLETO', label: 'Boleto' },
];

export default function NovaVendaConsertoPage() {
  const router = useRouter();
  const me = useMe();
  const units = me.memberships.map((m) => m.unit);

  const [customerSearch, setCustomerSearch] = useState('');
  const [customerResults, setCustomerResults] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const [showQuickRegister, setShowQuickRegister] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickPhone, setQuickPhone] = useState('');
  const [quickUnitId, setQuickUnitId] = useState(units[0]?.id ?? '');
  const [registering, setRegistering] = useState(false);

  const [items, setItems] = useState<ItemRow[]>([{ ...emptyItem }]);
  const [paymentMethod, setPaymentMethod] = useState('DINHEIRO');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [createOs, setCreateOs] = useState(true);
  const [expectedDate, setExpectedDate] = useState('');
  const [brokenPart, setBrokenPart] = useState<GlassesPart | null>(null);
  const [hoveredPart, setHoveredPart] = useState<GlassesPart | null>(null);
  const [intakeNotes, setIntakeNotes] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSearchCustomer(value: string) {
    setCustomerSearch(value);
    setSelectedCustomer(null);
    if (!value.trim()) {
      setCustomerResults([]);
      return;
    }
    try {
      const { customers } = await api.listCustomers(value);
      setCustomerResults(customers);
    } catch {
      setCustomerResults([]);
    }
  }

  async function handleQuickRegister(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!quickName.trim()) {
      setError('Informe o nome do cliente.');
      return;
    }
    setRegistering(true);
    try {
      const { customer } = await api.createCustomer({
        unitId: quickUnitId,
        name: quickName.trim(),
        phone: quickPhone.trim() || undefined,
      });
      setSelectedCustomer(customer);
      setShowQuickRegister(false);
      setQuickName('');
      setQuickPhone('');
    } catch {
      setError('Não foi possível cadastrar o cliente.');
    } finally {
      setRegistering(false);
    }
  }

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
    if (!selectedCustomer) {
      setError('Selecione ou cadastre o cliente do conserto.');
      return;
    }
    if (items.some((item) => !item.description.trim())) {
      setError('Descreva cada serviço/item do conserto.');
      return;
    }
    setLoading(true);
    try {
      const payloadItems: CreateSaleItemInput[] = items.map((item) => ({
        description: item.description,
        quantity: Number(item.quantity) || 1,
        unitPrice: Number(item.unitPrice) || 0,
        discount: Number(item.discount) || 0,
      }));

      const amount = Number(paymentAmount);
      const payments = amount > 0 ? [{ method: paymentMethod, amount }] : [];

      const { sale } = await api.createDirectSale(selectedCustomer.id, {
        type: 'CONSERTO',
        items: payloadItems,
        payments,
      });

      if (createOs) {
        const { serviceOrder } = await api.createServiceOrder(sale.id, {
          expectedDate: expectedDate ? new Date(expectedDate).toISOString() : undefined,
          notes: intakeNotes.trim() || undefined,
          brokenPart: brokenPart ?? undefined,
        });
        router.push(`/dashboard/os/${serviceOrder.id}`);
      } else {
        router.push('/dashboard/conserto');
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para registrar vendas de conserto nesta unidade.');
      } else {
        setError('Não foi possível registrar a venda de conserto.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Venda avulsa de conserto</h1>
          <p>Cobrança de serviços de conserto sem produtos de catálogo — ex.: troca de plaqueta, ajuste, solda</p>
        </div>
      </div>

      <form className="card" style={{ maxWidth: 860 }} onSubmit={handleSubmit}>
        {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}

        <div className="card-title">
          <h3>Cliente</h3>
        </div>
        {selectedCustomer ? (
          <div className="list-row">
            <span style={{ fontSize: 13 }}>
              <b>{selectedCustomer.name}</b> {selectedCustomer.phone ? `· ${selectedCustomer.phone}` : ''}
            </span>
            <span />
            <button type="button" className="btn-link" onClick={() => setSelectedCustomer(null)}>
              trocar
            </button>
          </div>
        ) : showQuickRegister ? (
          <div className="card" style={{ boxShadow: 'none', border: '1px solid var(--border)' }}>
            <div className="form-grid">
              {units.length > 1 && (
                <div className="field">
                  <label htmlFor="quick-unit">Unidade</label>
                  <select id="quick-unit" value={quickUnitId} onChange={(e) => setQuickUnitId(e.target.value)}>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="field">
                <label htmlFor="quick-name">Nome do cliente</label>
                <input id="quick-name" required value={quickName} onChange={(e) => setQuickName(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="quick-phone">Telefone</label>
                <input id="quick-phone" value={quickPhone} onChange={(e) => setQuickPhone(e.target.value)} />
              </div>
            </div>
            <div className="actions" style={{ marginLeft: 0, marginTop: 12 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowQuickRegister(false)}>
                Cancelar
              </button>
              <button type="button" className="btn btn-primary" onClick={handleQuickRegister} disabled={registering}>
                {registering ? 'Cadastrando...' : 'Cadastrar e usar'}
              </button>
            </div>
          </div>
        ) : (
          <div className="field">
            <label htmlFor="customer-search">Buscar cliente pelo nome</label>
            <input
              id="customer-search"
              value={customerSearch}
              onChange={(e) => handleSearchCustomer(e.target.value)}
              placeholder="Digite o nome do cliente..."
            />
            {customerResults.length > 0 && (
              <div className="card" style={{ marginTop: 8, padding: 8 }}>
                {customerResults.map((c) => (
                  <div
                    key={c.id}
                    className="list-row"
                    style={{ cursor: 'pointer' }}
                    onClick={() => {
                      setSelectedCustomer(c);
                      setCustomerResults([]);
                    }}
                  >
                    <span style={{ fontSize: 13 }}>{c.name}</span>
                    <span />
                    <small className="muted">{c.phone ?? c.email ?? ''}</small>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              className="btn-link"
              style={{ marginTop: 8 }}
              onClick={() => {
                setQuickName(customerSearch);
                setShowQuickRegister(true);
              }}
            >
              não achou? cadastrar cliente rápido
            </button>
          </div>
        )}

        <div className="card-title" style={{ marginTop: 20 }}>
          <h3>Itens do conserto</h3>
        </div>
        {items.map((item, index) => (
          <div
            key={index}
            className="item-row-grid"
            style={{ '--item-cols': '2fr 0.6fr 0.8fr 0.8fr auto', marginBottom: 8 } as React.CSSProperties}
          >
            <div className="field">
              <label>Descrição do serviço</label>
              <input
                required
                placeholder="Ex.: troca de plaqueta"
                value={item.description}
                onChange={(e) => updateItem(index, { description: e.target.value })}
              />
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
        </div>

        <div className="card-title" style={{ marginTop: 20 }}>
          <h3>Acompanhamento</h3>
        </div>
        <div className="form-grid">
          <div className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <input id="create-os" type="checkbox" checked={createOs} onChange={(e) => setCreateOs(e.target.checked)} />
            <label htmlFor="create-os" style={{ margin: 0 }}>
              Acompanhar no quadro de conserto
            </label>
          </div>
          {createOs && (
            <div className="field">
              <label htmlFor="expected-date">Previsão de entrega</label>
              <input
                id="expected-date"
                type="date"
                value={expectedDate}
                onChange={(e) => setExpectedDate(e.target.value)}
              />
            </div>
          )}
        </div>

        {createOs && (
          <div className="card" style={{ boxShadow: 'none', border: '1px solid var(--border)', marginTop: 12 }}>
            <div className="card-title">
              <h3 style={{ fontSize: 13 }}>Onde é o problema?</h3>
            </div>
            <GlassesBlueprint
              value={brokenPart}
              hovered={hoveredPart}
              onHover={setHoveredPart}
              onChange={setBrokenPart}
            />
            {brokenPart && (
              <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="status attention">{GLASSES_PART_LABELS[brokenPart]}</span>
                <button type="button" className="btn-link" style={{ fontSize: 11 }} onClick={() => setBrokenPart(null)}>
                  limpar marcação
                </button>
              </div>
            )}
            <div className="field" style={{ marginTop: 12 }}>
              <label htmlFor="intake-notes">Observação de quem está abrindo o serviço</label>
              <textarea
                id="intake-notes"
                placeholder="Ex.: cliente relata que a haste soltou ao guardar no case"
                value={intakeNotes}
                onChange={(e) => setIntakeNotes(e.target.value)}
              />
            </div>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 20 }}>
          <span>
            Total: <b style={{ fontSize: 18 }}>{total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</b>
          </span>
          <div className="actions" style={{ marginLeft: 0 }}>
            <button className="btn btn-secondary" type="button" onClick={() => router.back()}>
              Cancelar
            </button>
            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? 'Salvando...' : 'Registrar venda de conserto'}
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
