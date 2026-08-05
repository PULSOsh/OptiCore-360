'use client';

import { Fragment, useEffect, useState } from 'react';
import { api, ApiError, type TeamUser, type Role } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { EmptyState } from '@/lib/brand/EmptyState';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

export default function EquipePage() {
  const me = useMe();
  const units = me.memberships.map((m) => m.unit);

  const [users, setUsers] = useState<TeamUser[] | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const [showInvite, setShowInvite] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteUnitId, setInviteUnitId] = useState(units[0]?.id ?? '');
  const [inviteRoleId, setInviteRoleId] = useState('');
  const [inviting, setInviting] = useState(false);

  const [newMembershipUnitId, setNewMembershipUnitId] = useState(units[0]?.id ?? '');
  const [newMembershipRoleId, setNewMembershipRoleId] = useState('');

  async function reload() {
    try {
      const [{ users }, { roles }] = await Promise.all([api.listUsers(), api.listRoles()]);
      setUsers(users);
      setRoles(roles);
      if (!inviteRoleId && roles[0]) setInviteRoleId(roles[0].id);
      if (!newMembershipRoleId && roles[0]) setNewMembershipRoleId(roles[0].id);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 403
          ? 'Você não tem permissão para ver a equipe.'
          : 'Não foi possível carregar a equipe.',
      );
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleInvite(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setInviting(true);
    try {
      await api.inviteUser({ name: inviteName, email: inviteEmail, unitId: inviteUnitId, roleId: inviteRoleId });
      setShowInvite(false);
      setInviteName('');
      setInviteEmail('');
      reload();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'email_ja_cadastrado') {
        setError('Já existe uma conta com esse e-mail.');
      } else if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para convidar pessoas nesta unidade.');
      } else {
        setError('Não foi possível enviar o convite.');
      }
    } finally {
      setInviting(false);
    }
  }

  async function handleToggleActive(u: TeamUser) {
    setError(null);
    try {
      await api.updateUser(u.id, { isActive: !u.isActive });
      reload();
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'nao_pode_desativar_a_si_mesmo'
          ? 'Você não pode desativar a própria conta.'
          : 'Não foi possível atualizar o status.',
      );
    }
  }

  async function handleAddMembership(userId: string) {
    setError(null);
    try {
      await api.addMembership(userId, newMembershipUnitId, newMembershipRoleId);
      reload();
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'membership_ja_existe'
          ? 'Essa pessoa já tem acesso a essa unidade.'
          : 'Não foi possível adicionar o acesso.',
      );
    }
  }

  async function handleChangeRole(membershipId: string, roleId: string) {
    setError(null);
    try {
      await api.updateMembership(membershipId, roleId);
      reload();
    } catch {
      setError('Não foi possível trocar o papel.');
    }
  }

  async function handleRemoveMembership(membershipId: string) {
    setError(null);
    try {
      await api.removeMembership(membershipId);
      reload();
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'ultimo_acesso_do_usuario'
          ? 'Essa é a única unidade que essa pessoa acessa — remova adicionando outra antes, ou desative a conta.'
          : 'Não foi possível remover o acesso.',
      );
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Equipe</h1>
          <p>Quem tem acesso ao sistema, em qual unidade e com qual papel</p>
        </div>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => setShowInvite((v) => !v)}>
            {showInvite ? (
              'Cancelar'
            ) : (
              <>
                <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Convidar pessoa
              </>
            )}
          </button>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      {showInvite && (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={handleInvite}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="invite-name">Nome</label>
              <input id="invite-name" required value={inviteName} onChange={(e) => setInviteName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="invite-email">E-mail</label>
              <input
                id="invite-email"
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
            </div>
            {units.length > 1 && (
              <div className="field">
                <label htmlFor="invite-unit">Unidade</label>
                <select id="invite-unit" value={inviteUnitId} onChange={(e) => setInviteUnitId(e.target.value)}>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="field">
              <label htmlFor="invite-role">Papel</label>
              <select id="invite-role" value={inviteRoleId} onChange={(e) => setInviteRoleId(e.target.value)}>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="muted" style={{ fontSize: 11, marginTop: 8 }}>
            A pessoa recebe um e-mail com uma senha temporária pra fazer o primeiro acesso.
          </p>
          <div className="actions" style={{ marginLeft: 0, marginTop: 12 }}>
            <button className="btn btn-primary" type="submit" disabled={inviting}>
              {inviting ? 'Enviando...' : 'Enviar convite'}
            </button>
          </div>
        </form>
      )}

      {users === null ? null : users.length === 0 ? (
        <div className="card">
          <EmptyState illustration="no-data" title="Ninguém na equipe ainda" description="Convide a primeira pessoa pra começar." />
        </div>
      ) : (
        <div className="card table-card">
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>E-mail</th>
                  <th>Unidades / papéis</th>
                  <th>Status</th>
                  <th>Último acesso</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <Fragment key={u.id}>
                    <tr style={{ cursor: 'pointer' }} onClick={() => setExpanded(expanded === u.id ? null : u.id)}>
                      <td><b>{u.name}</b></td>
                      <td>{u.email}</td>
                      <td>
                        {u.memberships.map((m) => (
                          <span key={m.id} className="status info" style={{ marginRight: 4, marginBottom: 4, display: 'inline-block' }}>
                            {m.unit.name} · {m.role.name}
                          </span>
                        ))}
                      </td>
                      <td>
                        <span className={`status ${u.isActive ? 'ok' : 'critical'}`}>{u.isActive ? 'Ativo' : 'Inativo'}</span>
                      </td>
                      <td>{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString('pt-BR') : 'nunca acessou'}</td>
                      <td>
                        <OptiCoreIcon
                          name={expanded === u.id ? 'chevron-up' : 'chevron-down'}
                          size={16}
                          aria-hidden="true"
                          className="muted"
                        />
                      </td>
                    </tr>
                    {expanded === u.id && (
                      <tr>
                        <td colSpan={6}>
                          <div className="card" style={{ boxShadow: 'none', border: '1px solid var(--border)', margin: '4px 0' }}>
                            <div className="card-title">
                              <h3 style={{ fontSize: 12 }}>Acessos de {u.name}</h3>
                            </div>
                            {u.memberships.map((m) => (
                              <div
                                key={m.id}
                                className="list-row"
                                style={{ gridTemplateColumns: 'minmax(0,1fr) auto auto' }}
                              >
                                <span style={{ fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {m.unit.name}
                                </span>
                                <select
                                  style={{ height: 32, fontSize: 11 }}
                                  value={m.role.id}
                                  onChange={(e) => handleChangeRole(m.id, e.target.value)}
                                >
                                  {roles.map((r) => (
                                    <option key={r.id} value={r.id}>
                                      {r.name}
                                    </option>
                                  ))}
                                </select>
                                <button className="btn-link" style={{ fontSize: 11 }} onClick={() => handleRemoveMembership(m.id)}>
                                  remover acesso
                                </button>
                              </div>
                            ))}

                            <div
                              className="item-row-grid"
                              style={{ '--item-cols': '1fr 1fr auto', marginTop: 10 } as React.CSSProperties}
                            >
                              <div className="field">
                                <label style={{ fontSize: 10 }}>Adicionar unidade</label>
                                <select
                                  value={newMembershipUnitId}
                                  onChange={(e) => setNewMembershipUnitId(e.target.value)}
                                >
                                  {units.map((unit) => (
                                    <option key={unit.id} value={unit.id}>
                                      {unit.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="field">
                                <label style={{ fontSize: 10 }}>Papel</label>
                                <select
                                  value={newMembershipRoleId}
                                  onChange={(e) => setNewMembershipRoleId(e.target.value)}
                                >
                                  {roles.map((r) => (
                                    <option key={r.id} value={r.id}>
                                      {r.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ height: 40 }}
                                onClick={() => handleAddMembership(u.id)}
                              >
                                Adicionar
                              </button>
                            </div>

                            <div className="actions" style={{ marginLeft: 0, marginTop: 12 }}>
                              <button className="btn btn-secondary" onClick={() => handleToggleActive(u)}>
                                {u.isActive ? 'Desativar conta' : 'Reativar conta'}
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
