import '@testing-library/jest-dom/vitest';

import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { type AuthUser } from '../auth/authApi';
import { Team } from './Team';

const mocks = vi.hoisted(() => ({
  createMember: vi.fn(), deactivateMember: vi.fn(), listGoals: vi.fn(), listMembers: vi.fn(), listProfiles: vi.fn(), requestMemberPasswordReset: vi.fn(), updateMember: vi.fn(),
  currentUser: { id: 'admin-1', mustChangePassword: false, name: 'Ana', role: 'ADMIN' } as AuthUser,
}));
const { createMember, listGoals, listMembers, listProfiles, updateMember } = mocks;

vi.mock('../auth/AuthProvider', () => ({
  useAuth: () => ({ user: mocks.currentUser }),
}));

vi.mock('../services/teamApi', () => ({
  createMember: mocks.createMember,
  deactivateMember: mocks.deactivateMember,
  listGoals: mocks.listGoals,
  listMembers: mocks.listMembers,
  listProfiles: mocks.listProfiles,
  requestMemberPasswordReset: mocks.requestMemberPasswordReset,
  updateMember: mocks.updateMember,
}));

const member = {
  active: true,
  commissionRateBasisPoints: 250,
  discountLimitBasisPoints: null,
  emailNormalized: 'vendedor@opticore.test',
  id: 'seller-1',
  name: 'Marina Vendas',
  profileId: 'profile-1',
  role: 'CONSULTANT',
  permissions: ['SALES_CREATE', 'CUSTOMERS_READ'],
};

describe('Team', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.currentUser = { id: 'admin-1', mustChangePassword: false, name: 'Ana', role: 'ADMIN', permissions: ['ADMIN'] };
  });

  it('renders mobile member cards with translated role labels and administration controls', async () => {
    listMembers.mockResolvedValue([member]);
    listProfiles.mockResolvedValue([{ active: true, discountLimitBasisPoints: 1000, id: 'profile-1', name: 'Comercial' }]);
    listGoals.mockResolvedValue([]);

    render(<Team />);

    expect(await screen.findByText('Marina Vendas')).toBeVisible();
    expect(screen.getByText('Vendedor')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Editar Marina Vendas' })).toHaveClass('min-h-11');
    expect(screen.getByRole('button', { name: 'Adicionar membro' })).toBeVisible();
  });

  it('creates a member with an explicit zero discount limit while preserving an unset default', async () => {
    const user = userEvent.setup();
    listMembers.mockResolvedValue([]);
    listProfiles.mockResolvedValue([]);
    listGoals.mockResolvedValue([]);
    createMember.mockResolvedValue(member);

    render(<Team />);
    await screen.findByText('Nenhum membro encontrado.');
    await user.click(screen.getByRole('button', { name: 'Adicionar membro' }));
    await user.type(screen.getByLabelText('Nome'), 'Marina Vendas');
    await user.type(screen.getByLabelText('E-mail'), 'vendedor@opticore.test');
    expect(screen.getByRole('checkbox', { name: 'Definir limite individual de desconto' })).not.toBeChecked();
    await user.click(screen.getByRole('checkbox', { name: 'Definir limite individual de desconto' }));
    expect(screen.getByLabelText('Limite individual de desconto (%)')).toHaveValue(0);
    await user.click(screen.getByRole('button', { name: 'Salvar membro' }));

    expect(createMember).toHaveBeenCalledWith(expect.objectContaining({
      email: 'vendedor@opticore.test',
      discountLimitBasisPoints: 0,
      name: 'Marina Vendas',
      role: 'CONSULTANT',
      permissions: ['SALES_CREATE'],
    }));
  });

  it('keeps an unset discount limit distinct when editing a member', async () => {
    const user = userEvent.setup();
    listMembers.mockResolvedValue([member]);
    listProfiles.mockResolvedValue([]);
    listGoals.mockResolvedValue([]);
    updateMember.mockResolvedValue(member);

    render(<Team />);
    await screen.findByText('Marina Vendas');
    await user.click(screen.getByRole('button', { name: 'Editar Marina Vendas' }));

    expect(screen.getByRole('checkbox', { name: 'Definir limite individual de desconto' })).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Salvar membro' }));

    expect(updateMember).toHaveBeenCalledWith('seller-1', expect.objectContaining({ discountLimitBasisPoints: null }));
  });

  it('shows a safe permission state without administrative controls', async () => {
    mocks.currentUser = { id: 'seller-1', mustChangePassword: false, name: 'Marina', role: 'CONSULTANT', permissions: ['SALES_CREATE'] };

    render(<Team />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Você não tem permissão');
    expect(screen.queryByRole('button', { name: 'Adicionar membro' })).not.toBeInTheDocument();
  });
});
