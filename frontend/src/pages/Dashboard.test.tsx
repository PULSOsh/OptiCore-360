import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Dashboard } from './Dashboard';

const mocks = vi.hoisted(() => ({
  getConsultantDashboard: vi.fn(),
  listAppointments: vi.fn(),
  resolveActiveUser: vi.fn(),
}));

vi.mock('../dashboard/activeUser', () => ({
  ACTIVE_USER: { name: 'Sofia Consultora', role: 'CONSULTANT' },
  resolveActiveUser: mocks.resolveActiveUser,
}));
vi.mock('../services/dashboardApi', () => ({ getConsultantDashboard: mocks.getConsultantDashboard }));
vi.mock('../services/scheduleApi', () => ({ listAppointments: mocks.listAppointments }));

const consultant = { id: 'sofia-id', name: 'Sofia Consultora', role: 'CONSULTANT' };
const dashboard = {
  user: consultant,
  goal: { monthlyTargetCents: 100000, progressPercent: 60 },
  sales: { monthlyCents: 60000, todayCents: 12500, ticketAverageCents: 30000, commissionCents: 3600, eligibleOrderCount: 2 },
};

function renderDashboard() {
  return render(<MemoryRouter><Dashboard /></MemoryRouter>);
}

describe('Dashboard', () => {
  afterEach(cleanup);
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.resolveActiveUser.mockResolvedValue(consultant);
    mocks.getConsultantDashboard.mockResolvedValue(dashboard);
    mocks.listAppointments.mockResolvedValue([]);
  });

  it('shows personal sales goals and independently loaded routine', async () => {
    renderDashboard();

    expect(await screen.findByText('Olá, Sofia')).toBeInTheDocument();
    expect(screen.getByText('Meta mensal')).toBeInTheDocument();
    expect(screen.getByText(/125,00/)).toBeInTheDocument();
    expect(screen.getByText('Nenhum compromisso restante hoje.')).toBeInTheDocument();
    expect(mocks.listAppointments).toHaveBeenCalledWith(expect.objectContaining({ consultantId: 'sofia-id' }));
  });

  it('does not request personal sources if the active profile is unavailable', async () => {
    mocks.resolveActiveUser.mockResolvedValue(null);
    renderDashboard();

    expect(await screen.findByText('Perfil indisponível')).toBeInTheDocument();
    expect(mocks.getConsultantDashboard).not.toHaveBeenCalled();
    expect(mocks.listAppointments).not.toHaveBeenCalled();
  });

  it('shows a neutral routine state for a non-selling profile', async () => {
    mocks.resolveActiveUser.mockResolvedValue({ id: 'manager-id', name: 'Marina Gestora', role: 'MANAGER' });
    renderDashboard();

    expect(await screen.findByText('Rotina em foco')).toBeInTheDocument();
    expect(mocks.getConsultantDashboard).not.toHaveBeenCalled();
    expect(mocks.listAppointments).toHaveBeenCalledWith(expect.objectContaining({ consultantId: 'manager-id' }));
  });

  it('keeps commercial results available if agenda loading fails', async () => {
    mocks.listAppointments.mockRejectedValue(new Error('agenda offline'));
    renderDashboard();

    expect(await screen.findByText('Vendas de hoje')).toBeInTheDocument();
    expect(await screen.findByText('Não foi possível carregar sua rotina.')).toBeInTheDocument();
    expect(screen.getByText('Meta mensal')).toBeInTheDocument();
  });
});
