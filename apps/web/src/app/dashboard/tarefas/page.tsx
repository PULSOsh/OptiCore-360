'use client';

import { useEffect, useState } from 'react';
import { api, ApiError, type Task } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

const STAGES: { value: string; label: string }[] = [
  { value: 'PENDENTE', label: 'Pendente' },
  { value: 'EM_ANDAMENTO', label: 'Em andamento' },
  { value: 'CONCLUIDA', label: 'Concluída' },
];

const STAGE_ORDER = STAGES.map((s) => s.value);

function nextStage(stage: string): string | null {
  const index = STAGE_ORDER.indexOf(stage);
  if (index === -1 || index === STAGE_ORDER.length - 1) return null;
  return STAGE_ORDER[index + 1];
}

export default function TarefasPage() {
  const me = useMe();
  const units = me.memberships.map((m) => m.unit);
  const defaultUnitId = units[0]?.id ?? '';

  const [tasks, setTasks] = useState<Task[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [unitId, setUnitId] = useState(defaultUnitId);
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [saving, setSaving] = useState(false);

  async function reload() {
    try {
      const { tasks } = await api.listTasks();
      setTasks(tasks);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para consultar tarefas.');
      } else {
        setError('Não foi possível carregar as tarefas.');
      }
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await api.createTask({
        unitId,
        title,
        dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
      });
      setTitle('');
      setDueDate('');
      setShowNew(false);
      reload();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para criar tarefas.');
      } else {
        setError('Não foi possível criar a tarefa.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleAdvance(task: Task) {
    const next = nextStage(task.status);
    if (!next) return;
    setError(null);
    try {
      await api.updateTaskStatus(task.id, next);
      reload();
    } catch {
      setError('Não foi possível mover a tarefa.');
    }
  }

  async function handleCancel(task: Task) {
    setError(null);
    try {
      await api.updateTaskStatus(task.id, 'CANCELADA');
      reload();
    } catch {
      setError('Não foi possível cancelar a tarefa.');
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Tarefas</h1>
          <p>Lista, calendário e acompanhamento das pendências da equipe</p>
        </div>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => setShowNew((v) => !v)}>
            {showNew ? (
              'Cancelar'
            ) : (
              <>
                <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova tarefa
              </>
            )}
          </button>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      {showNew && (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={handleCreate}>
          <div className="item-row-grid" style={{ '--item-cols': '1fr 2fr 1fr auto' } as React.CSSProperties}>
            <div className="field">
              <label>Unidade</label>
              <select value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Título</label>
              <input required value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="field">
              <label>Prazo</label>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <button className="btn btn-primary" type="submit" disabled={saving} style={{ width: 'auto' }}>
              {saving ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      )}

      <div
        className="kanban-grid"
        style={{ '--kanban-cols': 'repeat(3, minmax(230px, 1fr))' } as React.CSSProperties}
      >
        {STAGES.map((stage) => {
          const stageTasks = tasks.filter((t) => t.status === stage.value);
          return (
            <div key={stage.value} className="card" style={{ minWidth: 230 }}>
              <div className="card-title">
                <h3 style={{ fontSize: 13 }}>
                  {stage.label} <span className="muted">({stageTasks.length})</span>
                </h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {stageTasks.length === 0 && <small className="muted">Nenhuma tarefa neste estágio.</small>}
                {stageTasks.map((task) => (
                  <div
                    key={task.id}
                    className="card"
                    style={{ padding: 10, boxShadow: 'none', border: '1px solid var(--border, #e2e8e4)' }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 800 }}>{task.title}</div>
                    {task.customer && (
                      <div style={{ fontSize: 11 }} className="muted">
                        Cliente: {task.customer.name}
                      </div>
                    )}
                    {task.dueDate && (
                      <div style={{ fontSize: 11 }} className="muted">
                        Prazo: {new Date(task.dueDate).toLocaleDateString('pt-BR')}
                      </div>
                    )}
                    <div style={{ fontSize: 11 }} className="muted">
                      Criado por {task.createdBy.name}
                    </div>
                    <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {nextStage(task.status) && (
                        <button className="btn-link" onClick={() => handleAdvance(task)}>
                          avançar
                        </button>
                      )}
                      {task.status !== 'CONCLUIDA' && (
                        <button className="btn-link" onClick={() => handleCancel(task)}>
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
