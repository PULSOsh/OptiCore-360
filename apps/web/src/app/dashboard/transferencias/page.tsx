'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type FrameTransfer } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { EmptyState } from '@/lib/brand/EmptyState';

export default function TransferenciasPage() {
  const me = useMe();
  const unitIds = me.memberships.map((m) => m.unit.id);
  const [transfers, setTransfers] = useState<FrameTransfer[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    try {
      const { transfers } = await api.listFrameTransfers();
      setTransfers(transfers);
    } catch {
      setError('Não foi possível carregar as transferências.');
    }
  }

  useEffect(() => {
    reload();
  }, []);

  async function handleReceive(id: string) {
    setError(null);
    try {
      await api.receiveFrameTransfer(id);
      reload();
    } catch {
      setError('Não foi possível confirmar o recebimento.');
    }
  }

  async function handleCancel(id: string) {
    setError(null);
    try {
      await api.cancelFrameTransfer(id);
      reload();
    } catch {
      setError('Não foi possível cancelar a transferência.');
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Transferências entre unidades</h1>
          <p>Armações em trânsito entre matriz, filiais e franquias</p>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      {transfers.length === 0 ? (
        <div className="card">
          <EmptyState
            illustration="empty-stock"
            title="Nenhuma transferência em andamento"
            description="Transferências entre unidades aparecem aqui assim que uma armação for enviada de uma loja para outra."
          />
        </div>
      ) : (
        <div className="card table-card">
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Armação</th>
                  <th>De</th>
                  <th>Para</th>
                  <th>Iniciada em</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {transfers.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <Link className="btn-link" href={`/dashboard/armacoes/${t.frameId}`}>
                        {t.frame?.brand} {t.frame?.code}
                      </Link>
                    </td>
                    <td>{t.fromUnit?.name}</td>
                    <td>{t.toUnit?.name}</td>
                    <td>{new Date(t.createdAt).toLocaleDateString('pt-BR')}</td>
                    <td>
                      {unitIds.includes(t.toUnitId) && (
                        <button className="btn-link" onClick={() => handleReceive(t.id)}>
                          confirmar recebimento
                        </button>
                      )}{' '}
                      <button className="btn-link" onClick={() => handleCancel(t.id)}>
                        cancelar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
