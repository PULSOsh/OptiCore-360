import '@testing-library/jest-dom/vitest';

import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

import { Calendar } from './Calendar';

const mocks = vi.hoisted(() => ({
  listAppointments: vi.fn(),
  listConsultants: vi.fn(),
  listLocations: vi.fn(),
  listProfessionals: vi.fn(),
  listScheduleCustomers: vi.fn(),
  updateAppointmentStatus: vi.fn(),
}));

vi.mock('../services/scheduleApi', () => mocks);

describe('Calendar', () => {
  afterEach(cleanup);
  beforeEach(() => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
    vi.clearAllMocks();
    mocks.listAppointments.mockResolvedValue([]);
    mocks.listConsultants.mockResolvedValue([]);
    mocks.listLocations.mockResolvedValue([]);
    mocks.listProfessionals.mockResolvedValue([]);
    mocks.listScheduleCustomers.mockResolvedValue([]);
  });

  it('initializes the appointment type filter from type=TASK', async () => {
    render(<MemoryRouter initialEntries={['/calendar?type=TASK']}><Calendar /></MemoryRouter>);

    expect(await screen.findByRole('combobox', { name: 'Tipo de compromisso' })).toHaveValue('TASK');
  });

  it('uses the day view and collapses filters on a compact screen', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    const user = userEvent.setup();

    render(<MemoryRouter initialEntries={['/calendar?type=TASK']}><Calendar /></MemoryRouter>);

    expect(await screen.findByRole('button', { name: 'Dia' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Mostrar filtros' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('combobox', { name: 'Tipo de compromisso' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mostrar filtros' }));

    expect(screen.getByRole('combobox', { name: 'Tipo de compromisso' })).toHaveValue('TASK');
  });
});
