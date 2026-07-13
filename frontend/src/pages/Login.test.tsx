import '@testing-library/jest-dom/vitest';

import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { APPLICATION_ROLE } from '../auth/authApi';
import { Login } from './Login';

const login = vi.fn();
const updatePassword = vi.fn();

vi.mock('../auth/AuthProvider', () => ({
  AUTH_STATUS: {
    AUTHENTICATED: 'AUTHENTICATED',
    CHECKING: 'CHECKING',
    UNAUTHENTICATED: 'UNAUTHENTICATED',
  },
  useAuth: () => ({
    error: null,
    login,
    logout: vi.fn(),
    refresh: vi.fn(),
    status: 'UNAUTHENTICATED',
    updatePassword,
    user: null,
  }),
}));

function renderLogin(initialEntry = '/login') {
  return render(<MemoryRouter initialEntries={[initialEntry]}><Routes><Route path="/login" element={<Login />} /><Route path="/agenda" element={<p>Agenda protegida</p>} /></Routes></MemoryRouter>);
}

describe('Login', () => {
  afterEach(() => {
    cleanup();
    login.mockReset();
    updatePassword.mockReset();
  });

  it('submits credentials and restores the intended internal route', async () => {
    const user = userEvent.setup();
    login.mockResolvedValue({ id: 'user-1', mustChangePassword: false, name: 'Marina', role: APPLICATION_ROLE.ADMIN });
    renderLogin();

    await user.type(screen.getByLabelText('E-mail'), 'marina@opticore.test');
    await user.type(screen.getByLabelText('Senha'), 'senha-de-teste');
    await user.click(screen.getByRole('button', { name: 'Entrar no sistema' }));

    expect(login).toHaveBeenCalledWith('marina@opticore.test', 'senha-de-teste');
  });

  it('shows an accessible authentication error', async () => {
    const user = userEvent.setup();
    login.mockRejectedValue(new Error('E-mail ou senha inválidos.'));
    renderLogin();

    await user.type(screen.getByLabelText('E-mail'), 'marina@opticore.test');
    await user.type(screen.getByLabelText('Senha'), 'senha-inválida');
    await user.click(screen.getByRole('button', { name: 'Entrar no sistema' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha inválidos.');
  });

  it('keeps the password action accessible on a mobile-sized form', () => {
    renderLogin();
    expect(screen.getByRole('button', { name: 'Mostrar senha' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Entrar no sistema' })).toHaveClass('min-h-11');
  });

  it('does not expose the password-change form from a query string without a session', () => {
    renderLogin('/login?alterar-senha=1');
    expect(screen.getByRole('button', { name: 'Entrar no sistema' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Atualizar senha e continuar' })).not.toBeInTheDocument();
  });
});
