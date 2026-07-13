import '@testing-library/jest-dom/vitest';

import { cleanup, render, screen } from '@testing-library/react';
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
});
