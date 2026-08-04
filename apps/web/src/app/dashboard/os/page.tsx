'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api, type ServiceOrder } from '@/lib/api';

const STAGES: { value: string; label: string }[] = [
  { value: 'AGUARDANDO_LABORATORIO', label: 'Aguardando laboratório' },
  { value: 'EM_MONTAGEM', label: 'Em montagem' },
  { value: 'CONFERENCIA', label: 'Conferência' },
  { value: 'PRONTO_ENTREGA', label: 'Pronto para entrega' },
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

export default function MontagemPage() {
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [onlyOverdue, setOnlyOverdue] = useState(false);

  async function reload() {
    try {
      const { serviceOrders } = await api.listAllServiceOrders('MONTAGEM');
      setOrders(serviceOrders);
    } catch {
      setError('Não foi possível carregar as ordens de serviço.');
    }
  }

  useEffect(() => {
    reload();
  }, []);

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (onlyOverdue && !isOverdue(o)) return false;
      if (!term) return true;
      return (
        (o.customer?.name ?? '').toLowerCase().includes(term) ||
        (o.sourceRecordId ?? '').toLowerCase().includes(term) ||
        o.id.toLowerCase().includes(term)
      );
    });
  }, [orders, search, onlyOverdue]);

  const overdueCount = useMemo(() => orders.filter(isOverdue).length, [orders]);

  async function handleAdvance(order: ServiceOrder) {
    const next = nextStage(order.status);
    if (!next) return;
    setError(null);
    try {
      await api.updateServiceOrderStatus(order.id, next);
      reload();
    } catch {
      setError('Não foi possível mover a ordem de serviço.');
    }
  }

  async function handleCancel(order: ServiceOrder) {
    setError(null);
    try {
      await api.updateServiceOrderStatus(order.id, 'CANCELADA');
      reload();
    } catch {
      setError('Não foi possível cancelar a ordem de serviço.');
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Montagem</h1>
          <p>Ordens de serviço da venda de óculos — laboratório, montagem e entrega</p>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <input
          className="input"
          style={{ flex: 1, minWidth: 220 }}
          placeholder="Buscar por cliente ou código da OS..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <span className={`chip ${!onlyOverdue ? 'active' : ''}`} onClick={() => setOnlyOverdue(false)}>
          Todas
        </span>
        <span className={`chip ${onlyOverdue ? 'active' : ''}`} onClick={() => setOnlyOverdue(true)}>
          Atrasadas {overdueCount > 0 ? `(${overdueCount})` : ''}
        </span>
      </div>

      <div
        className="kanban-grid"
        style={{ '--kanban-cols': 'repeat(5, minmax(230px, 1fr))' } as React.CSSProperties}
      >
        {STAGES.map((stage) => {
          const stageOrders = filteredOrders.filter((o) => o.status === stage.value);
          return (
            <div key={stage.value} className="card" style={{ minWidth: 230 }}>
              <div className="card-title">
                <h3 style={{ fontSize: 13 }}>
                  {stage.label} <span className="muted">({stageOrders.length})</span>
                </h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {stageOrders.length === 0 && <small className="muted">Nenhuma OS neste estágio.</small>}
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
                        {order.sourceRecordId ? ` · OS #${order.sourceRecordId}` : ''}
                      </Link>
                      <div style={{ fontSize: 11, marginTop: 4 }} className="muted">
                        {order.items?.length ?? order.sale?.items.length ?? 0} item(ns) · aberta em{' '}
                        {new Date(order.openedAt ?? order.createdAt).toLocaleDateString('pt-BR')}
                      </div>
                      {order.expectedDate && (
                        <div
                          style={{ fontSize: 11, color: overdue ? 'var(--danger)' : undefined }}
                          className={overdue ? undefined : 'muted'}
                        >
                          {overdue ? 'Atrasada — previsão ' : 'Previsão: '}
                          {new Date(order.expectedDate).toLocaleDateString('pt-BR')}
                        </div>
                      )}
                      <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {nextStage(order.status) && (
                          <button
                            className="btn btn-secondary"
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
