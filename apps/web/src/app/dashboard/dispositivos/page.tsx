'use client';

import { useEffect, useState } from 'react';
import { api, ApiError, type Device } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { EmptyState } from '@/lib/brand/EmptyState';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

const PURPOSE_LABELS: Record<string, string> = {
  PDV_CONSERTO: 'PDV externo · conserto',
};

export default function DispositivosPage() {
  const me = useMe();
  const units = me.memberships.map((m) => m.unit);

  const [devices, setDevices] = useState<Device[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState('');
  const [unitId, setUnitId] = useState(units[0]?.id ?? '');
  const [saving, setSaving] = useState(false);
  const [createdKey, setCreatedKey] = useState<{ name: string; apiKey: string } | null>(null);

  async function reload() {
    try {
      const { devices } = await api.listDevices();
      setDevices(devices);
    } catch {
      setError('Não foi possível carregar os dispositivos.');
    }
  }

  useEffect(() => {
    reload();
  }, []);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const { apiKey } = await api.createDevice({ unitId, name, purpose: 'PDV_CONSERTO' });
      setCreatedKey({ name, apiKey });
      setShowNew(false);
      setName('');
      reload();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para cadastrar dispositivos nesta unidade.');
      } else {
        setError('Não foi possível cadastrar o dispositivo.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleRevoke(device: Device) {
    setError(null);
    try {
      await api.revokeDevice(device.id);
      reload();
    } catch {
      setError('Não foi possível revogar o dispositivo.');
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>PDV externo (dispositivos)</h1>
          <p>Terminais de conserto autenticados por chave de dispositivo, fora do login normal</p>
        </div>
        <div className="actions">
          <a className="btn btn-secondary" href="/pdv/conserto" target="_blank" rel="noreferrer">
            Abrir terminal
          </a>
          <button className="btn btn-primary" onClick={() => setShowNew((v) => !v)}>
            {showNew ? (
              'Cancelar'
            ) : (
              <>
                <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Novo dispositivo
              </>
            )}
          </button>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      {createdKey && (
        <div className="card" style={{ marginBottom: 16, border: '2px solid var(--warning)' }}>
          <div className="card-title">
            <h3>Chave do dispositivo &quot;{createdKey.name}&quot;</h3>
          </div>
          <p style={{ fontSize: 13 }}>
            Esta chave só aparece <b>uma única vez</b>. No navegador do terminal físico, abra o link abaixo e cole a
            chave — só precisa fazer isso uma vez por aparelho.
          </p>
          <div className="card" style={{ boxShadow: 'none', border: '1px solid var(--border)', wordBreak: 'break-all', fontFamily: 'monospace', fontSize: 12 }}>
            {createdKey.apiKey}
          </div>
          <div className="list-row">
            <span style={{ fontSize: 12 }}>Link do terminal</span>
            <span />
            <code style={{ fontSize: 12 }}>{typeof window !== 'undefined' ? window.location.origin : ''}/pdv/conserto</code>
          </div>
          <div className="actions" style={{ marginLeft: 0, marginTop: 12, flexWrap: 'wrap', gap: 8 }}>
            <a className="btn btn-primary" href="/pdv/conserto" target="_blank" rel="noreferrer" style={{ width: 'auto' }}>
              Abrir terminal em nova aba
            </a>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/pdv/conserto`)}
            >
              Copiar link
            </button>
            <button className="btn btn-secondary" onClick={() => setCreatedKey(null)}>
              Entendi, já copiei a chave
            </button>
          </div>
        </div>
      )}

      {showNew && (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={handleCreate}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="device-name">Nome do terminal</label>
              <input
                id="device-name"
                required
                placeholder="Ex.: Balcão de conserto — loja 1"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            {units.length > 1 && (
              <div className="field">
                <label htmlFor="device-unit">Unidade</label>
                <select id="device-unit" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="actions" style={{ marginLeft: 0, marginTop: 16 }}>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? 'Gerando chave...' : 'Gerar dispositivo'}
            </button>
          </div>
        </form>
      )}

      {devices.length === 0 ? (
        <div className="card">
          <EmptyState
            illustration="no-data"
            title="Nenhum dispositivo cadastrado"
            description="Cadastre um terminal para liberar o PDV externo de conserto."
          />
        </div>
      ) : (
        <div className="card table-card">
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Finalidade</th>
                  <th>Status</th>
                  <th>Último uso</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {devices.map((d) => (
                  <tr key={d.id}>
                    <td>{d.name}</td>
                    <td>{PURPOSE_LABELS[d.purpose] ?? d.purpose}</td>
                    <td>
                      <span className={`status ${d.isActive ? 'ok' : 'critical'}`}>
                        {d.isActive ? 'Ativo' : 'Revogado'}
                      </span>
                    </td>
                    <td>{d.lastUsedAt ? new Date(d.lastUsedAt).toLocaleString('pt-BR') : 'nunca usado'}</td>
                    <td>
                      {d.isActive && (
                        <button
                          className="btn btn-secondary"
                          style={{ padding: '6px 10px', fontSize: 11 }}
                          onClick={() => handleRevoke(d)}
                        >
                          Revogar
                        </button>
                      )}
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
