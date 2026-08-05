'use client';

import { useEffect, useState } from 'react';
import { ApiError, deviceApi, type DeviceCustomer, type DeviceSaleItemInput } from '@/lib/api';

const STORAGE_KEY = 'opticore_device_key';

interface ItemRow {
  description: string;
  quantity: string;
  unitPrice: string;
  discount: string;
}

const emptyItem: ItemRow = { description: '', quantity: '1', unitPrice: '', discount: '0' };

const PAYMENT_METHODS: { value: string; label: string }[] = [
  { value: 'DINHEIRO', label: 'Dinheiro' },
  { value: 'CARTAO_CREDITO', label: 'Crédito' },
  { value: 'CARTAO_DEBITO', label: 'Débito' },
  { value: 'PIX', label: 'Pix' },
];

function currency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function SetupScreen({ onSaved }: { onSaved: (key: string) => void }) {
  const [key, setKey] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setChecking(true);
    try {
      await deviceApi.listCustomers(key.trim());
      localStorage.setItem(STORAGE_KEY, key.trim());
      onSaved(key.trim());
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError('Chave inválida ou revogada. Confira com o administrador.');
      } else {
        setError('Não foi possível validar a chave. Verifique a conexão.');
      }
    } finally {
      setChecking(false);
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <form className="card" style={{ maxWidth: 420, width: '100%' }} onSubmit={handleSubmit}>
        <div className="card-title">
          <h3>Configurar este terminal</h3>
        </div>
        <p style={{ fontSize: 13 }} className="muted">
          Cole a chave de dispositivo gerada em Configurações → PDV externo.
        </p>
        {error && <div className="auth-error">{error}</div>}
        <div className="field">
          <label htmlFor="device-key">Chave do dispositivo</label>
          <textarea
            id="device-key"
            required
            rows={3}
            style={{ fontFamily: 'monospace', fontSize: 12 }}
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
        </div>
        <button className="btn btn-primary" type="submit" disabled={checking} style={{ marginTop: 12 }}>
          {checking ? 'Validando...' : 'Ativar terminal'}
        </button>
      </form>
    </div>
  );
}

function CheckoutScreen({ apiKey, onReset }: { apiKey: string; onReset: () => void }) {
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerResults, setCustomerResults] = useState<DeviceCustomer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<DeviceCustomer | null>(null);

  const [items, setItems] = useState<ItemRow[]>([{ ...emptyItem }]);
  const [paymentMethod, setPaymentMethod] = useState('DINHEIRO');

  const [showQuickRegister, setShowQuickRegister] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickPhone, setQuickPhone] = useState('');
  const [registering, setRegistering] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  async function handleQuickRegister() {
    setError(null);
    if (!quickName.trim()) {
      setError('Informe o nome do cliente.');
      return;
    }
    setRegistering(true);
    try {
      const { customer } = await deviceApi.createCustomer(apiKey, quickName.trim(), quickPhone.trim() || undefined);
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

  async function handleSearchCustomer(value: string) {
    setCustomerSearch(value);
    setSelectedCustomer(null);
    if (!value.trim()) {
      setCustomerResults([]);
      return;
    }
    try {
      const { customers } = await deviceApi.listCustomers(apiKey, value);
      setCustomerResults(customers);
    } catch {
      setCustomerResults([]);
    }
  }

  function updateItem(index: number, next: Partial<ItemRow>) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...next } : item)));
  }

  function addItem() {
    setItems((prev) => [...prev, { ...emptyItem }]);
  }

  const total = items.reduce((sum, item) => {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.unitPrice) || 0;
    const discount = Number(item.discount) || 0;
    return sum + qty * price - discount;
  }, 0);

  function resetForm() {
    setSelectedCustomer(null);
    setCustomerSearch('');
    setCustomerResults([]);
    setShowQuickRegister(false);
    setQuickName('');
    setQuickPhone('');
    setItems([{ ...emptyItem }]);
    setSuccess(false);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!selectedCustomer) {
      setError('Selecione o cliente.');
      return;
    }
    if (items.some((item) => !item.description.trim())) {
      setError('Descreva cada serviço.');
      return;
    }
    setLoading(true);
    try {
      const payloadItems: DeviceSaleItemInput[] = items.map((item) => ({
        description: item.description,
        quantity: Number(item.quantity) || 1,
        unitPrice: Number(item.unitPrice) || 0,
        discount: Number(item.discount) || 0,
      }));
      await deviceApi.createSale(apiKey, {
        customerId: selectedCustomer.id,
        items: payloadItems,
        payments: total > 0 ? [{ method: paymentMethod, amount: total }] : [],
      });
      setSuccess(true);
    } catch {
      setError('Não foi possível registrar a venda. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
        <div className="card" style={{ maxWidth: 420, width: '100%', textAlign: 'center' }}>
          <h2 style={{ color: 'var(--success)' }}>Venda registrada!</h2>
          <p style={{ fontSize: 14 }}>{selectedCustomer?.name} — {currency(total)}</p>
          <button
            className="btn btn-primary"
            style={{ marginTop: 16 }}
            onClick={() => {
              resetForm();
            }}
          >
            Próximo atendimento
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', padding: 24, maxWidth: 640, margin: '0 auto' }}>
      <div className="page-head">
        <div>
          <h1 style={{ fontSize: 22 }}>PDV de conserto</h1>
          <p>Cobrança rápida de serviços de conserto</p>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      <form className="card" onSubmit={handleSubmit}>
        <div className="card-title">
          <h3>Cliente</h3>
        </div>
        {selectedCustomer ? (
          <div className="list-row">
            <span />
            <span style={{ fontSize: 15 }}>
              <b>{selectedCustomer.name}</b> {selectedCustomer.phone ? `· ${selectedCustomer.phone}` : ''}
            </span>
            <button type="button" className="btn-link" onClick={() => setSelectedCustomer(null)}>
              trocar
            </button>
          </div>
        ) : showQuickRegister ? (
          <div>
            <input
              autoFocus
              style={{ height: 48, fontSize: 16, marginBottom: 8 }}
              placeholder="Nome do cliente"
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
            />
            <input
              style={{ height: 48, fontSize: 16, marginBottom: 8 }}
              placeholder="Telefone (opcional)"
              value={quickPhone}
              onChange={(e) => setQuickPhone(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-secondary" style={{ height: 48 }} onClick={() => setShowQuickRegister(false)}>
                Cancelar
              </button>
              <button type="button" className="btn btn-primary" style={{ height: 48 }} onClick={handleQuickRegister} disabled={registering}>
                {registering ? 'Cadastrando...' : 'Cadastrar e usar'}
              </button>
            </div>
          </div>
        ) : (
          <div className="field">
            <input
              autoFocus
              style={{ height: 48, fontSize: 16 }}
              value={customerSearch}
              onChange={(e) => handleSearchCustomer(e.target.value)}
              placeholder="Nome do cliente..."
            />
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
                <span />
                <span style={{ fontSize: 15 }}>{c.name}</span>
                <small className="muted">{c.phone ?? ''}</small>
              </div>
            ))}
            <button
              type="button"
              className="btn-link"
              style={{ marginTop: 8, fontSize: 13 }}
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
          <h3>Serviços</h3>
        </div>
        {items.map((item, index) => (
          <div key={index} style={{ marginBottom: 12 }}>
            <input
              placeholder="Descrição do serviço"
              style={{ height: 44, fontSize: 15, marginBottom: 6 }}
              value={item.description}
              onChange={(e) => updateItem(index, { description: e.target.value })}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input
                type="number"
                step="0.01"
                placeholder="Preço"
                style={{ height: 44, fontSize: 15 }}
                value={item.unitPrice}
                onChange={(e) => updateItem(index, { unitPrice: e.target.value })}
              />
              <input
                type="number"
                min="1"
                placeholder="Qtd"
                style={{ height: 44, fontSize: 15 }}
                value={item.quantity}
                onChange={(e) => updateItem(index, { quantity: e.target.value })}
              />
            </div>
          </div>
        ))}
        <button type="button" className="btn btn-secondary" onClick={addItem}>
          + adicionar serviço
        </button>

        <div className="card-title" style={{ marginTop: 20 }}>
          <h3>Pagamento</h3>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
          {PAYMENT_METHODS.map((m) => (
            <button
              key={m.value}
              type="button"
              className={`btn ${paymentMethod === m.value ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setPaymentMethod(m.value)}
              style={{ height: 48 }}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 20 }}>
          <span style={{ fontSize: 15 }}>
            Total: <b style={{ fontSize: 22 }}>{currency(total)}</b>
          </span>
          <button className="btn btn-primary" type="submit" disabled={loading} style={{ height: 52, width: 'auto', padding: '0 24px' }}>
            {loading ? 'Registrando...' : 'Cobrar'}
          </button>
        </div>
      </form>

      <div style={{ textAlign: 'center', marginTop: 24 }}>
        <button className="btn-link" onClick={onReset} style={{ fontSize: 11 }}>
          trocar dispositivo
        </button>
      </div>
    </div>
  );
}

export default function PdvConsertoPage() {
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setApiKey(localStorage.getItem(STORAGE_KEY));
    setLoaded(true);
  }, []);

  function handleReset() {
    localStorage.removeItem(STORAGE_KEY);
    setApiKey(null);
  }

  if (!loaded) return null;

  return apiKey ? (
    <CheckoutScreen apiKey={apiKey} onReset={handleReset} />
  ) : (
    <SetupScreen onSaved={(key) => setApiKey(key)} />
  );
}
