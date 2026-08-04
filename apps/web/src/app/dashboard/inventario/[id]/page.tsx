'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api, ApiError, type InventoryCount, type InventoryCountItem } from '@/lib/api';
import { useSetCrumb } from '@/lib/crumb-context';

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  EM_ANDAMENTO: { label: 'Em andamento', className: 'attention' },
  CONCLUIDA: { label: 'Concluída (aguardando aprovação)', className: 'attention' },
  CANCELADA: { label: 'Cancelada', className: 'critical' },
};

function itemLabel(item: InventoryCountItem): string {
  if (item.itemType === 'FRAME') {
    return item.frame ? `${item.frame.brand} ${item.frame.model ?? ''} · ${item.frame.code}` : 'Armação removida';
  }
  return item.lens ? `${item.lens.manufacturer} ${item.lens.line}` : 'Lente removida';
}

function EditableQuantity({
  item,
  onSave,
}: {
  item: InventoryCountItem;
  onSave: (value: number) => Promise<void>;
}) {
  const [value, setValue] = useState(item.countedQuantity !== null ? String(item.countedQuantity) : '');
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      await onSave(Number(value) || 0);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      <input
        type="number"
        min="0"
        style={{ width: 70, height: 32 }}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <button className="btn-link" onClick={handleSave} disabled={saving}>
        {saving ? '...' : 'salvar'}
      </button>
    </div>
  );
}

export default function InventarioDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [count, setCount] = useState<InventoryCount | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanCode, setScanCode] = useState('');
  const [scanError, setScanError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useSetCrumb(count ? `Inventário · ${count.unit?.name ?? ''}` : undefined);

  async function reload() {
    try {
      const { inventoryCount } = await api.getInventoryCount(params.id);
      setCount(inventoryCount);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 404 ? 'Contagem não encontrada.' : 'Erro ao carregar.');
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function handleScan(event: React.FormEvent) {
    event.preventDefault();
    if (!scanCode.trim()) return;
    setScanError(null);
    try {
      await api.scanInventoryItem(params.id, scanCode.trim());
      setScanCode('');
      reload();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'item_nao_encontrado') {
        setScanError('Nenhuma armação com esse código nesta unidade.');
      } else {
        setScanError('Não foi possível registrar a leitura.');
      }
    }
  }

  async function handleUpdateItem(itemId: string, countedQuantity: number) {
    try {
      await api.updateInventoryItem(params.id, itemId, countedQuantity);
      reload();
    } catch {
      setScanError('Não foi possível salvar a contagem deste item.');
    }
  }

  async function handleFinish() {
    setBusy(true);
    setError(null);
    try {
      await api.finishInventoryCount(params.id);
      reload();
    } catch {
      setError('Não foi possível finalizar a contagem.');
    } finally {
      setBusy(false);
    }
  }

  async function handleApprove() {
    setBusy(true);
    setError(null);
    try {
      await api.approveInventoryCount(params.id);
      reload();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para aprovar contagens de inventário.');
      } else {
        setError('Não foi possível aprovar a contagem.');
      }
    } finally {
      setBusy(false);
    }
  }

  if (error) return <div className="auth-error">{error}</div>;
  if (!count) return null;

  const status = STATUS_LABEL[count.status] ?? { label: count.status, className: 'info' };
  const items = count.items ?? [];
  const frameItems = items.filter((i) => i.itemType === 'FRAME');
  const lensItems = items.filter((i) => i.itemType === 'LENS');
  const divergentCount = items.filter((i) => i.divergence).length;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Contagem de inventário — {count.unit?.name}</h1>
          <p>
            Iniciada por {count.startedBy?.name} em {new Date(count.startedAt).toLocaleString('pt-BR')}
          </p>
        </div>
        <div className="actions" style={{ flexWrap: 'wrap', gap: 8 }}>
          <span className={`status ${status.className}`}>{status.label}</span>
          {count.status === 'EM_ANDAMENTO' && (
            <button className="btn btn-primary" onClick={handleFinish} disabled={busy}>
              Finalizar contagem
            </button>
          )}
          {count.status === 'CONCLUIDA' && (
            <button className="btn btn-primary" onClick={handleApprove} disabled={busy}>
              Aprovar e ajustar estoque
            </button>
          )}
          <button className="btn btn-secondary" onClick={() => router.push('/dashboard/inventario')}>
            Voltar
          </button>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="card" style={{ marginBottom: 16 }}>
        <small className="muted">
          {items.length} item(ns) na contagem · {divergentCount} com divergência
        </small>
      </div>

      {count.status === 'EM_ANDAMENTO' && (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={handleScan}>
          <div className="card-title">
            <h3>Bipar armação</h3>
          </div>
          {scanError && <div className="auth-error">{scanError}</div>}
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              autoFocus
              style={{ flex: 1, height: 44, fontSize: 15 }}
              placeholder="Código da armação (etiqueta)"
              value={scanCode}
              onChange={(e) => setScanCode(e.target.value)}
            />
            <button className="btn btn-primary" type="submit" style={{ width: 'auto' }}>
              Registrar
            </button>
          </div>
          <p className="muted" style={{ fontSize: 11, marginTop: 8 }}>
            Lentes não têm código de barras individual — ajuste a quantidade contada diretamente na lista abaixo.
          </p>
        </form>
      )}

      <div className="card table-card" style={{ marginBottom: 16 }}>
        <div className="card-title">
          <h3>Armações ({frameItems.length})</h3>
        </div>
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Esperado</th>
                <th>Contado</th>
                <th>Divergência</th>
              </tr>
            </thead>
            <tbody>
              {frameItems.map((item) => (
                <tr key={item.id}>
                  <td>{itemLabel(item)}</td>
                  <td>{item.expectedQuantity}</td>
                  <td>
                    {count.status === 'EM_ANDAMENTO' ? (
                      <EditableQuantity item={item} onSave={(v) => handleUpdateItem(item.id, v)} />
                    ) : (
                      (item.countedQuantity ?? '—')
                    )}
                  </td>
                  <td>
                    {item.divergence ? (
                      <span className={`status ${item.divergence > 0 ? 'info' : 'critical'}`}>
                        {item.divergence > 0 ? `+${item.divergence}` : item.divergence}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card table-card">
        <div className="card-title">
          <h3>Lentes ({lensItems.length})</h3>
        </div>
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Esperado</th>
                <th>Contado</th>
                <th>Divergência</th>
              </tr>
            </thead>
            <tbody>
              {lensItems.map((item) => (
                <tr key={item.id}>
                  <td>{itemLabel(item)}</td>
                  <td>{item.expectedQuantity}</td>
                  <td>
                    {count.status === 'EM_ANDAMENTO' ? (
                      <EditableQuantity item={item} onSave={(v) => handleUpdateItem(item.id, v)} />
                    ) : (
                      (item.countedQuantity ?? '—')
                    )}
                  </td>
                  <td>
                    {item.divergence ? (
                      <span className={`status ${item.divergence > 0 ? 'info' : 'critical'}`}>
                        {item.divergence > 0 ? `+${item.divergence}` : item.divergence}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
