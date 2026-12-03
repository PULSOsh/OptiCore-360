'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, ApiError, type ServiceOrder } from '@/lib/api';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';
import { useMe } from '@/lib/me-context';
import { ResumoCaixaConsertoWidget } from '../caixa/resumo-conserto-widget';

const STAGES: { value: string; label: string }[] = [
  { value: 'CONSERTANDO', label: 'Consertando' },
  { value: 'FINALIZANDO', label: 'Finalizando' },
  { value: 'ENTREGUE', label: 'Entregue' },
];

const STAGE_ORDER = STAGES.map((s) => s.value);

function nextStage(stage: string): string | null {
  const index = STAGE_ORDER.indexOf(stage);
  if (index === -1 || index === STAGE_ORDER.length - 1) return null;
  return STAGE_ORDER[index + 1];
}

function isOverdue(order: ServiceOrder): boolean {
  if (!order.expectedDate) return false;
  if (order.status === 'ENTREGUE' || order.status === 'CANCELADA') return false;
  return new Date(order.expectedDate).getTime() < Date.now();
}

function isStaleServiceOrderError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 409);
}

export default function ConsertoPage() {
  const router = useRouter();
  const me = useMe();
  const units = me.memberships.map((m) => m.unit);
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  async function reload() {
    try {
      const { serviceOrders } = await api.listAllServiceOrders('CONSERTO');
      setOrders(serviceOrders);
    } catch {
      setError('Não foi possível carregar os consertos.');
    }
  }

  useEffect(() => {
    reload();
  }, []);

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return orders;
    return orders.filter(
      (o) =>
        (o.customer?.name ?? '').toLowerCase().includes(term) ||
        (o.sourceRecordId ?? '').toLowerCase().includes(term) ||
        o.id.toLowerCase().includes(term),
    );
  }, [orders, search]);

  async function handleAdvance(order: ServiceOrder) {
    const next = nextStage(order.status);
    if (!next) return;
    if (next === 'ENTREGUE' && !window.confirm('Confirma a entrega deste conserto ao cliente? Essa ação não poderá ser desfeita.')) return;
    setError(null);
    try {
      await api.updateServiceOrderStatus(order.id, next);
      await reload();
    } catch (err) {
      setError('Não foi possível mover o conserto.');
      if (isStaleServiceOrderError(err)) await reload();
    }
  }

  async function handleCancel(order: ServiceOrder) {
    if (!window.confirm('Confirma o cancelamento deste conserto? Essa ação não poderá ser desfeita.')) return;
    setError(null);
    try {
      await api.updateServiceOrderStatus(order.id, 'CANCELADA');
      await reload();
    } catch (err) {
      setError('Não foi possível cancelar o conserto.');
      if (isStaleServiceOrderError(err)) await reload();
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Conserto</h1>
          <p>Troca de mola, ajustes, solda — consertos avulsos, separados da montagem de óculos vendidos</p>
        </div>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => router.push('/dashboard/conserto/nova-venda')}>
            <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova venda de conserto
          </button>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      {units.length > 0 && (
        <div className="grid grid-3" style={{ marginBottom: 16 }}>
          {units.map((u) => (
            <ResumoCaixaConsertoWidget key={u.id} unitId={u.id} unitName={u.name} />
          ))}
        </div>
      )}

      <div className="card" style={{ marginBottom: 16 }}>
        <input
          className="input"
          placeholder="Buscar por cliente ou código..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div
        className="kanban-grid"
        style={{ '--kanban-cols': 'repeat(3, minmax(260px, 1fr))' } as React.CSSProperties}
      >
        {STAGES.map((stage) => {
          const stageOrders = filteredOrders.filter((o) => o.status === stage.value);
          return (
            <div key={stage.value} className="card" style={{ minWidth: 260 }}>
              <div className="card-title">
                <h3 style={{ fontSize: 13 }}>
                  {stage.label} <span className="muted">({stageOrders.length})</span>
                </h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {stageOrders.length === 0 && <small className="muted">Nenhum conserto neste estágio.</small>}
                {stageOrders.map((order) => {
                  const overdue = isOverdue(order);
                  return (
                    <div
                      key={order.id}
                      className="card"
                      style={{
                        padding: 10,
                        boxShadow: 'none',
                        border: `1px solid ${overdue ? 'var(--danger)' : 'var(--border)'}`,
                      }}
                    >
                      <Link className="btn-link" href={`/dashboard/os/${order.id}`} style={{ fontSize: 13, fontWeight: 800 }}>
                        {order.customer?.name ?? 'Cliente'}
                      </Link>
                      <div style={{ fontSize: 11, marginTop: 4 }} className="muted">
                        {order.items?.length ?? order.sale?.items.length ?? 0} item(ns) · aberto em{' '}
                        {new Date(order.openedAt ?? order.createdAt).toLocaleDateString('pt-BR')}
                      </div>
                      {order.expectedDate && (
                        <div
                          style={{ fontSize: 11, color: overdue ? 'var(--danger)' : undefined }}
                          className={overdue ? undefined : 'muted'}
                        >
                          {overdue ? 'Atrasado — previsão ' : 'Previsão: '}
                          {new Date(order.expectedDate).toLocaleDateString('pt-BR')}
                        </div>
                      )}
                      <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {nextStage(order.status) && (
                          <button
                            className="btn btn-primary"
                            style={{ padding: '6px 10px', fontSize: 11 }}
                            onClick={() => handleAdvance(order)}
                          >
                            Avançar
                          </button>
                        )}
                        {stage.value !== 'ENTREGUE' && (
                          <button className="btn-link" style={{ fontSize: 11 }} onClick={() => handleCancel(order)}>
                            cancelar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
