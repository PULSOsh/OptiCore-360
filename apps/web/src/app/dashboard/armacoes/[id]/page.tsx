'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api, ApiError, type Frame, type FrameTransfer } from '@/lib/api';
import { useSetCrumb } from '@/lib/crumb-context';
import { useMe } from '@/lib/me-context';
import { EditarArmacaoForm } from './editar-armacao-form';

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  DISPONIVEL: { label: 'Disponível', className: 'ok' },
  RESERVADA: { label: 'Reservada', className: 'attention' },
  VENDIDA: { label: 'Vendida', className: 'info' },
  MANUTENCAO: { label: 'Manutenção', className: 'attention' },
  DANIFICADA: { label: 'Danificada', className: 'critical' },
  EM_TRANSITO: { label: 'Em trânsito', className: 'attention' },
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
  EM_TRANSITO: [],
};

export default function ArmacaoDetailPage() {
  const params = useParams<{ id: string }>();
  const me = useMe();
  const units = me.memberships.map((m) => m.unit);
  const [frame, setFrame] = useState<Frame | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [pendingTransfer, setPendingTransfer] = useState<FrameTransfer | null>(null);
  const [showTransferForm, setShowTransferForm] = useState(false);
  const [targetUnitId, setTargetUnitId] = useState('');
  const [showEditForm, setShowEditForm] = useState(false);

  useSetCrumb(frame ? `${frame.brand} ${frame.code}` : undefined);

  function reload() {
    api
      .getFrame(params.id)
      .then((r) => setFrame(r.frame))
      .catch((err) => {
        setError(err instanceof ApiError && err.status === 404 ? 'Armação não encontrada.' : 'Erro ao carregar.');
      });
    api
      .listFrameTransfers()
      .then((r) => setPendingTransfer(r.transfers.find((t) => t.frameId === params.id) ?? null))
      .catch(() => setPendingTransfer(null));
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

  async function handleCreateTransfer() {
    setStatusError(null);
    if (!targetUnitId) {
      setStatusError('Selecione a unidade de destino.');
      return;
    }
    try {
      await api.createFrameTransfer(params.id, targetUnitId);
      setShowTransferForm(false);
      setTargetUnitId('');
      reload();
    } catch {
      setStatusError('Não foi possível iniciar a transferência.');
    }
  }

  async function handlePrintLabel() {
    setStatusError(null);
    try {
      const blob = await api.generateLabelsPdf({ template: 'ARMACAO', ids: [params.id] });
      window.open(URL.createObjectURL(blob), '_blank');
    } catch {
      setStatusError('Não foi possível gerar a etiqueta.');
    }
  }

  async function handleReceiveTransfer() {
    if (!pendingTransfer) return;
    setStatusError(null);
    try {
      await api.receiveFrameTransfer(pendingTransfer.id);
      reload();
    } catch {
      setStatusError('Não foi possível confirmar o recebimento.');
    }
  }

  async function handleCancelTransfer() {
    if (!pendingTransfer) return;
    setStatusError(null);
    try {
      await api.cancelFrameTransfer(pendingTransfer.id);
      reload();
    } catch {
      setStatusError('Não foi possível cancelar a transferência.');
    }
  }

  if (error) return <div className="auth-error">{error}</div>;
  if (!frame) return null;

  const status = STATUS_LABEL[frame.status] ?? { label: frame.status, className: 'info' };
  const transitions = STATUS_TRANSITIONS[frame.status] ?? [];
  const otherUnits = units.filter((u) => u.id !== frame.unitId);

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
          {frame.status === 'DISPONIVEL' && otherUnits.length > 0 && (
            <button className="btn btn-secondary" onClick={() => setShowTransferForm((v) => !v)}>
              {showTransferForm ? 'Cancelar' : 'Transferir'}
            </button>
          )}
          <button className="btn btn-secondary" onClick={() => setShowEditForm((v) => !v)}>
            {showEditForm ? 'Cancelar edição' : 'Editar'}
          </button>
          <button className="btn btn-secondary" onClick={handlePrintLabel}>
            Imprimir etiqueta
          </button>
        </div>
      </div>

      {statusError && <div className="auth-error" style={{ marginBottom: 16 }}>{statusError}</div>}

      {showEditForm && (
        <EditarArmacaoForm
          frame={frame}
          onCancel={() => setShowEditForm(false)}
          onSaved={() => {
            setShowEditForm(false);
            reload();
          }}
        />
      )}

      {showTransferForm && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-title">
            <h3>Transferir para outra unidade</h3>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="targetUnit">Unidade de destino</label>
              <select id="targetUnit" value={targetUnitId} onChange={(e) => setTargetUnitId(e.target.value)}>
                <option value="">Selecione...</option>
                {otherUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="actions" style={{ marginLeft: 0, marginTop: 16 }}>
            <button className="btn btn-primary" onClick={handleCreateTransfer}>
              Iniciar transferência
            </button>
          </div>
        </div>
      )}

      {pendingTransfer && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-title">
            <h3>Transferência em andamento</h3>
          </div>
          <p style={{ fontSize: 13 }}>
            De <b>{pendingTransfer.fromUnit?.name}</b> para <b>{pendingTransfer.toUnit?.name}</b>, iniciada em{' '}
            {new Date(pendingTransfer.createdAt).toLocaleDateString('pt-BR')}.
          </p>
          <div className="actions" style={{ marginLeft: 0 }}>
            {units.some((u) => u.id === pendingTransfer.toUnitId) && (
              <button className="btn btn-primary" onClick={handleReceiveTransfer}>
                Confirmar recebimento
              </button>
            )}
            <button className="btn btn-secondary" onClick={handleCancelTransfer}>
              Cancelar transferência
            </button>
          </div>
        </div>
      )}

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
            <span />
            <span style={{ fontSize: 11 }}>Preço de venda</span>
            <b style={{ fontSize: 11 }}>
              {frame.price
                ? Number(frame.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                : 'não definido'}
            </b>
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
