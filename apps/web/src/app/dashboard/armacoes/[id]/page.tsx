'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api, ApiError, type Frame } from '@/lib/api';
import { useSetCrumb } from '@/lib/crumb-context';

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  DISPONIVEL: { label: 'Disponível', className: 'ok' },
  RESERVADA: { label: 'Reservada', className: 'attention' },
  VENDIDA: { label: 'Vendida', className: 'info' },
  MANUTENCAO: { label: 'Manutenção', className: 'attention' },
  DANIFICADA: { label: 'Danificada', className: 'critical' },
};

const STATUS_TRANSITIONS: Record<string, { status: string; label: string }[]> = {
  DISPONIVEL: [
    { status: 'RESERVADA', label: 'Reservar' },
    { status: 'MANUTENCAO', label: 'Enviar p/ manutenção' },
    { status: 'DANIFICADA', label: 'Marcar danificada' },
  ],
  RESERVADA: [
    { status: 'DISPONIVEL', label: 'Liberar reserva' },
    { status: 'VENDIDA', label: 'Marcar vendida' },
  ],
  MANUTENCAO: [
    { status: 'DISPONIVEL', label: 'Marcar disponível' },
    { status: 'DANIFICADA', label: 'Marcar danificada' },
  ],
  DANIFICADA: [{ status: 'MANUTENCAO', label: 'Enviar p/ manutenção' }],
  VENDIDA: [],
};

export default function ArmacaoDetailPage() {
  const params = useParams<{ id: string }>();
  const [frame, setFrame] = useState<Frame | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  useSetCrumb(frame ? `${frame.brand} ${frame.code}` : undefined);

  function reload() {
    api
      .getFrame(params.id)
      .then((r) => setFrame(r.frame))
      .catch((err) => {
        setError(err instanceof ApiError && err.status === 404 ? 'Armação não encontrada.' : 'Erro ao carregar.');
      });
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function handleStatusChange(status: string) {
    setStatusError(null);
    try {
      await api.updateFrameStatus(params.id, status);
      reload();
    } catch {
      setStatusError('Não foi possível atualizar o status da armação.');
    }
  }

  if (error) return <div className="auth-error">{error}</div>;
  if (!frame) return null;

  const status = STATUS_LABEL[frame.status] ?? { label: frame.status, className: 'info' };
  const transitions = STATUS_TRANSITIONS[frame.status] ?? [];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>
            {frame.brand} {frame.model ?? ''}
          </h1>
          <p>Código {frame.code}</p>
        </div>
        <div className="actions" style={{ flexWrap: 'wrap', gap: 8 }}>
          <span className={`status ${status.className}`}>{status.label}</span>
          {transitions.map((t) => (
            <button key={t.status} className="btn btn-secondary" onClick={() => handleStatusChange(t.status)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {statusError && <div className="auth-error" style={{ marginBottom: 16 }}>{statusError}</div>}

      <div className="grid grid-2">
        <div className="card">
          <div className="card-title">
            <h3>Representação da armação</h3>
            <span className="status ok">
              {frame.aro && frame.ponte ? `${Number(frame.aro)}□${Number(frame.ponte)}` : 'sem medidas'}
            </span>
          </div>
          <div
            style={{
              height: 220,
              borderRadius: 18,
              background: 'linear-gradient(145deg, var(--beige-100), #fff)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <div className="glasses" style={{ transform: 'scale(2.2)' }}>
              <i />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-title">
            <h3>Ficha técnica</h3>
          </div>
          <div className="list-row">
            <span style={{ fontSize: 11 }}>Material</span>
            <span />
            <b style={{ fontSize: 11 }}>{frame.material}</b>
          </div>
          <div className="list-row">
            <span style={{ fontSize: 11 }}>Cor</span>
            <span />
            <b style={{ fontSize: 11 }}>{frame.color ?? '—'}</b>
          </div>
          <div className="list-row">
            <span style={{ fontSize: 11 }}>Aro / Ponte / Diagonal</span>
            <span />
            <b style={{ fontSize: 11 }}>
              {frame.aro ? Number(frame.aro) : '—'} / {frame.ponte ? Number(frame.ponte) : '—'} /{' '}
              {frame.diagonalMaior ? Number(frame.diagonalMaior) : '—'}
            </b>
          </div>
          <div className="list-row">
            <span style={{ fontSize: 11 }}>Localização</span>
            <span />
            <b style={{ fontSize: 11 }}>{frame.location ?? 'não informada'}</b>
          </div>
        </div>
      </div>
    </>
  );
}
