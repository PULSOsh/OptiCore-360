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

export default function ArmacaoDetailPage() {
  const params = useParams<{ id: string }>();
  const [frame, setFrame] = useState<Frame | null>(null);
  const [error, setError] = useState<string | null>(null);

  useSetCrumb(frame ? `${frame.brand} ${frame.code}` : undefined);

  useEffect(() => {
    api
      .getFrame(params.id)
      .then((r) => setFrame(r.frame))
      .catch((err) => {
        setError(err instanceof ApiError && err.status === 404 ? 'Armação não encontrada.' : 'Erro ao carregar.');
      });
  }, [params.id]);

  if (error) return <div className="auth-error">{error}</div>;
  if (!frame) return null;

  const status = STATUS_LABEL[frame.status] ?? { label: frame.status, className: 'info' };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>
            {frame.brand} {frame.model ?? ''}
          </h1>
          <p>Código {frame.code}</p>
        </div>
        <div className="actions">
          <span className={`status ${status.className}`}>{status.label}</span>
        </div>
      </div>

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
