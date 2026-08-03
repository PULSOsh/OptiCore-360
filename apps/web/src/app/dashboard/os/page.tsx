'use client';

import { useEffect, useState } from 'react';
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

export default function ConsertoOculosPage() {
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    try {
      const { serviceOrders } = await api.listAllServiceOrders();
      setOrders(serviceOrders);
    } catch {
      setError('Não foi possível carregar as ordens de serviço.');
    }
  }

  useEffect(() => {
    reload();
  }, []);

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
          <h1>Conserto de óculos</h1>
          <p>Acompanhamento das ordens de serviço em produção, por estágio</p>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div
        className="kanban-grid"
        style={{ '--kanban-cols': 'repeat(5, minmax(230px, 1fr))' } as React.CSSProperties}
      >
        {STAGES.map((stage) => {
          const stageOrders = orders.filter((o) => o.status === stage.value);
          return (
            <div key={stage.value} className="card" style={{ minWidth: 230 }}>
              <div className="card-title">
                <h3 style={{ fontSize: 13 }}>
                  {stage.label} <span className="muted">({stageOrders.length})</span>
                </h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {stageOrders.length === 0 && <small className="muted">Nenhuma OS neste estágio.</small>}
                {stageOrders.map((order) => (
                  <div
                    key={order.id}
                    className="card"
                    style={{ padding: 10, boxShadow: 'none', border: '1px solid var(--border, #e2e8e4)' }}
                  >
                    <Link className="btn-link" href={`/dashboard/clientes/${order.customerId}`} style={{ fontSize: 13, fontWeight: 800 }}>
                      {order.customer?.name ?? 'Cliente'}{order.sourceRecordId ? ` · OS #${order.sourceRecordId}` : ''}
                    </Link>
                    <div style={{ fontSize: 11, marginTop: 4 }} className="muted">
                      {order.items?.length ?? order.sale?.items.length ?? 0} item(ns) · aberta em{' '}
                      {new Date(order.openedAt ?? order.createdAt).toLocaleDateString('pt-BR')}
                    </div>
                    {order.expectedDate && (
                      <div style={{ fontSize: 11 }} className="muted">
                        Previsão: {new Date(order.expectedDate).toLocaleDateString('pt-BR')}
                      </div>
                    )}
                    <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {nextStage(order.status) && (
                        <button className="btn-link" onClick={() => handleAdvance(order)}>
                          avançar
                        </button>
                      )}
                      {stage.value !== 'ENTREGUE' && (
                        <button className="btn-link" onClick={() => handleCancel(order)}>
                          cancelar
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
