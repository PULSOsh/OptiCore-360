import '@testing-library/jest-dom/vitest';

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const state = vi.hoisted(() => ({ status: 'CHECKING', user: null as { mustChangePassword: boolean } | null }));

vi.mock('./AuthProvider', () => ({
  AUTH_STATUS: { AUTHENTICATED: 'AUTHENTICATED', CHECKING: 'CHECKING', UNAUTHENTICATED: 'UNAUTHENTICATED' },
  useAuth: () => state,
}));

import { RequireAuth } from './RequireAuth';

function renderProtectedRoute() {
  return render(<MemoryRouter initialEntries={['/sales']}><Routes><Route element={<RequireAuth />}><Route path="/sales" element={<p>Conteúdo protegido</p>} /></Route><Route path="/login" element={<p>Tela de login</p>} /></Routes></MemoryRouter>);
}

describe('RequireAuth', () => {
  afterEach(cleanup);

  it('waits for session restoration without rendering protected content', () => {
    state.status = 'CHECKING';
    state.user = null;
    renderProtectedRoute();
    expect(screen.getByText('Carregando sua sessão…')).toBeInTheDocument();
    expect(screen.queryByText('Conteúdo protegido')).not.toBeInTheDocument();
  });

  it('redirects unauthenticated users to login', () => {
    state.status = 'UNAUTHENTICATED';
    state.user = null;
    renderProtectedRoute();
    expect(screen.getByText('Tela de login')).toBeInTheDocument();
  });

  it('does not render operational content while a password change is mandatory', () => {
    state.status = 'AUTHENTICATED';
    state.user = { mustChangePassword: true };
    renderProtectedRoute();
    expect(screen.getByText('Tela de login')).toBeInTheDocument();
    expect(screen.queryByText('Conteúdo protegido')).not.toBeInTheDocument();
  });
});
