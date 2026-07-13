import '@testing-library/jest-dom/vitest';

import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { Layout } from './Layout';

vi.mock('../auth/AuthProvider', () => ({
  useAuth: () => ({
    logout: vi.fn(),
    user: { id: 'user-test', mustChangePassword: false, name: 'Sofia Consultora', role: 'CONSULTANT' },
  }),
}));

function renderLayout() {
  return render(
    <MemoryRouter>
      <Routes>
        <Route element={<Layout />}><Route index element={<p>Conteúdo</p>} /><Route path="settings" element={<p>Configurações</p>} /></Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('Layout', () => {
  afterEach(cleanup);

  it('moves settings into an accessible profile menu', async () => {
    const user = userEvent.setup();
    renderLayout();

    expect(screen.queryByText('Configurações')).not.toBeInTheDocument();
    const profileButton = screen.getAllByRole('button', { name: /Sofia Consultora/i })[0];
    await user.click(profileButton);

    expect(profileButton).toHaveAttribute('aria-haspopup', 'menu');
    expect(profileButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menuitem', { name: /Perfil \(Em breve\)/i })).toBeDisabled();
    expect(screen.getByRole('menuitem', { name: 'Configurações' })).toBeInTheDocument();
  });

  it('closes the desktop profile menu and restores focus to its trigger after route selection', async () => {
    const user = userEvent.setup();
    renderLayout();
    const profileButton = screen.getByRole('button', { name: /Sofia Consultora/i });

    await user.click(profileButton);
    await user.click(screen.getByRole('menuitem', { name: 'Configurações' }));

    await waitFor(() => expect(screen.queryByRole('menu', { name: 'Menu do perfil' })).not.toBeInTheDocument());
    expect(profileButton).toHaveFocus();
    expect(screen.getByText('Configurações')).toBeInTheDocument();
  });

  it('opens a labelled mobile drawer, locks scroll, and restores focus after Escape', async () => {
    const user = userEvent.setup();
    renderLayout();
    const trigger = screen.getByRole('button', { name: 'Abrir menu lateral' });

    expect(trigger).toHaveClass('h-11', 'w-11');
    await user.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Menu lateral' })).toHaveAttribute('aria-modal', 'true');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(document.body.style.overflow).toBe('hidden');

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menu lateral' })).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });
});
