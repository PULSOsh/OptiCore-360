'use client';

import { useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

const TYPE_LABELS: Record<string, string> = {
  MATRIZ: 'Matriz',
  FILIAL: 'Filial',
  FRANQUIA: 'Franquia',
};

export default function UnidadesPage() {
  const me = useMe();
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState('FILIAL');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await api.createUnit({ name, type });
      window.location.reload();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para criar unidades.');
      } else {
        setError('Não foi possível criar a unidade.');
      }
      setSaving(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Unidades</h1>
          <p>Matriz, filiais e franquias da {me.tenant?.name}</p>
        </div>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => setShowNew((v) => !v)}>
            {showNew ? (
              'Cancelar'
            ) : (
              <>
                <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova unidade
              </>
            )}
          </button>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      {showNew && (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={handleCreate}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="name">Nome</label>
              <input id="name" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="type">Tipo</label>
              <select id="type" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="FILIAL">Filial</option>
                <option value="FRANQUIA">Franquia</option>
                <option value="MATRIZ">Matriz</option>
              </select>
            </div>
          </div>
          <div className="actions" style={{ marginLeft: 0, marginTop: 16 }}>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar unidade'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-3">
        {me.memberships.map((m) => (
          <div className="card" key={m.unit.id}>
            <div className="card-title">
              <h3>{m.unit.name}</h3>
              <span className="status info">{TYPE_LABELS[m.unit.type] ?? m.unit.type}</span>
            </div>
            <small className="muted">Seu papel: {m.role.name}</small>
          </div>
        ))}
      </div>
    </>
  );
}
