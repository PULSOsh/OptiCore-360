'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api, type Sale } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { useSetCrumb } from '@/lib/crumb-context';

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  DINHEIRO: 'Dinheiro',
  CARTAO_CREDITO: 'Cartão de crédito',
  CARTAO_DEBITO: 'Cartão de débito',
  PIX: 'Pix',
  CREDIARIO: 'Crediário',
  BOLETO: 'Boleto',
};

const SALE_STATUS_LABELS: Record<string, string> = {
  ABERTA: 'Aberta',
  PARCIAL: 'Pagamento parcial',
  PAGA: 'Paga',
  CANCELADA: 'Cancelada',
};

function currency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function ComprovanteVendaPage() {
  const params = useParams<{ id: string }>();
  const me = useMe();
  useSetCrumb('Comprovante');
  const [sale, setSale] = useState<Sale | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingDate, setEditingDate] = useState(false);
  const [saleDateDraft, setSaleDateDraft] = useState('');
  const [savingDate, setSavingDate] = useState(false);

  useEffect(() => {
    api
      .getSale(params.id)
      .then((r) => setSale(r.sale))
      .catch(() => setError('Não foi possível carregar o comprovante.'));
  }, [params.id]);

  function dateInputValue(value: string): string {
    const date = new Date(value);
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }

  async function saveSaleDate() {
    if (!saleDateDraft) return;
    setSavingDate(true);
    try {
      const response = await api.updateSaleDate(params.id, saleDateDraft);
      setSale(response.sale);
      setEditingDate(false);
    } catch {
      setError('Não foi possível alterar a data da venda.');
    } finally {
      setSavingDate(false);
    }
  }

  if (error) {
    return <div className="auth-error">{error}</div>;
  }

  if (!sale) {
    return null;
  }

  return (
    <>
      <div className="page-head no-print">
        <div>
          <h1>Comprovante de venda</h1>
          <p>Documento interno — não é nota fiscal</p>
        </div>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => window.print()}>
            Imprimir / salvar PDF
          </button>
        </div>
      </div>

      <div className="card" style={{ maxWidth: 720 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h2 style={{ margin: 0 }}>{me.tenant?.name}</h2>
            <small className="muted">Comprovante de venda nº {sale.id.slice(0, 8).toUpperCase()}</small>
          </div>
          <div style={{ textAlign: 'right' }}>
            <small className="muted" style={{ display: 'block' }}>
              Data da venda: {new Date(sale.saleDate).toLocaleDateString('pt-BR')}
            </small>
            <div className="no-print" style={{ margin: '6px 0' }}>
              {editingDate ? (
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input
                    type="date"
                    value={saleDateDraft}
                    onChange={(event) => setSaleDateDraft(event.target.value)}
                    aria-label="Data da venda"
                  />
                  <button className="btn btn-primary" style={{ width: 'auto' }} onClick={() => void saveSaleDate()} disabled={savingDate}>
                    {savingDate ? 'Salvando...' : 'Salvar'}
                  </button>
                  <button className="btn btn-secondary" style={{ width: 'auto' }} onClick={() => setEditingDate(false)} disabled={savingDate}>
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  className="btn-link"
                  onClick={() => {
                    setSaleDateDraft(dateInputValue(sale.saleDate));
                    setEditingDate(true);
                  }}
                >
                  alterar data da venda
                </button>
              )}
            </div>
            <span className="status ok">{SALE_STATUS_LABELS[sale.status] ?? sale.status}</span>
          </div>
        </div>

        <div style={{ margin: '16px 0' }}>
          <small className="muted">Cliente</small>
          <p style={{ margin: '4px 0 0', fontWeight: 600 }}>{sale.customer?.name ?? '—'}</p>
        </div>

        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Descrição</th>
                <th>Qtd</th>
                <th>Preço unit.</th>
                <th>Desconto</th>
                <th>Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {sale.items.map((item) => {
                const subtotal = item.quantity * Number(item.unitPrice) - Number(item.discount);
                return (
                  <tr key={item.id}>
                    <td>{item.description}</td>
                    <td>{item.quantity}</td>
                    <td>{currency(Number(item.unitPrice))}</td>
                    <td>{currency(Number(item.discount))}</td>
                    <td>{currency(subtotal)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
          <div style={{ minWidth: 220 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18 }}>
              <b>Total</b>
              <b>{currency(sale.total)}</b>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <span className="muted">Pago</span>
              <span>{currency(sale.paid)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <span className="muted">Saldo</span>
              <span>{currency(sale.balance)}</span>
            </div>
          </div>
        </div>

        {sale.payments.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <small className="muted">Pagamentos</small>
            {sale.payments.map((p) => (
              <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginTop: 4 }}>
                <span>
                  {PAYMENT_METHOD_LABELS[p.method] ?? p.method}
                  {p.installments > 1 ? ` (${p.installments}x)` : ''}
                </span>
                <span>{currency(Number(p.amount))}</span>
              </div>
            ))}
          </div>
        )}

        {sale.installments.length > 0 && (
          <div style={{ marginTop: 16 }} className="no-print">
            <small className="muted">Parcelas do crediário</small>
            {sale.installments.map((inst) => (
              <div key={inst.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginTop: 4 }}>
                <span>
                  Parcela {inst.number}/{sale.installments.length} — vence{' '}
                  {new Date(inst.dueDate).toLocaleDateString('pt-BR')}
                  {inst.status === 'PAGO' ? (
                    <span className="status ok" style={{ marginLeft: 6 }}>
                      paga
                    </span>
                  ) : (
                    <span className="status attention" style={{ marginLeft: 6 }}>
                      pendente
                    </span>
                  )}
                </span>
                <span>{currency(Number(inst.amount))}</span>
              </div>
            ))}
          </div>
        )}

        <p className="muted" style={{ fontSize: 11, marginTop: 24 }}>
          Comprovante interno gerado pelo OptiCore 360. Não substitui nota fiscal (NF-e/NFC-e).
        </p>
      </div>
    </>
  );
}
