import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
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

function appointment(title: string, date: string) {
  return {
    id: title,
    customerId: 'customer-id',
    customer: { id: 'customer-id', name: 'Cliente exemplo', phone: '85999999999', tags: [], prescriptions: [], orders: [] },
    title,
    date,
    durationMinutes: 30,
    type: 'EXAM',
    origin: 'INTERNAL',
    status: 'CONFIRMED',
    reminderMinutes: 30,
    prescriptionReceived: false,
  };
}

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  let reject: (reason?: unknown) => void = () => undefined;
  const promise = new Promise<T>((fulfill, fail) => { resolve = fulfill; reject = fail; });
  return { promise, reject, resolve };
}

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
    expect(screen.getByText('Nenhum compromisso futuro nos próximos 30 dias.')).toBeInTheDocument();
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

  it('keeps the routine available if commercial loading fails', async () => {
    mocks.getConsultantDashboard.mockRejectedValue(new Error('commercial offline'));
    mocks.listAppointments.mockResolvedValue([appointment('Exame de amanhã', new Date(Date.now() + 86_400_000).toISOString())]);
    renderDashboard();

    expect(await screen.findByText('Não foi possível carregar seu resumo comercial.')).toBeInTheDocument();
    expect(screen.getByText('Exame de amanhã')).toBeInTheDocument();
    expect(screen.queryByText('Meta mensal')).not.toBeInTheDocument();
  });

  it('shows loading states while the independent sections are pending', async () => {
    const pendingCommercial = deferred<typeof dashboard>();
    const pendingRoutine = deferred<ReturnType<typeof appointment>[]>();
    mocks.getConsultantDashboard.mockReturnValue(pendingCommercial.promise);
    mocks.listAppointments.mockReturnValue(pendingRoutine.promise);
    renderDashboard();

    expect(await screen.findByText('Carregando resumo comercial')).toBeInTheDocument();
    expect(screen.getByText('Carregando rotina')).toBeInTheDocument();
    pendingCommercial.resolve(dashboard);
    pendingRoutine.resolve([]);
    expect(await screen.findByText('Meta mensal')).toBeInTheDocument();
  });

  it('loads a next-day appointment while limiting open tasks to today', async () => {
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString();
    mocks.listAppointments.mockResolvedValue([
      appointment('Exame de amanhã', tomorrow),
      { ...appointment('Tarefa de amanhã', tomorrow), type: 'TASK' },
    ]);
    renderDashboard();

    expect(await screen.findByText('Exame de amanhã')).toBeInTheDocument();
    expect(screen.queryByText('Tarefa de amanhã')).not.toBeInTheDocument();
    expect(mocks.listAppointments).toHaveBeenCalledWith(expect.objectContaining({ consultantId: 'sofia-id' }));
  });

  it('retries commercial data without retaining stale commercial cards after a failed retry', async () => {
    const user = userEvent.setup();
    const retry = deferred<typeof dashboard>();
    mocks.getConsultantDashboard.mockRejectedValueOnce(new Error('commercial offline')).mockReturnValueOnce(retry.promise);
    renderDashboard();

    expect(await screen.findByText('Não foi possível carregar seu resumo comercial.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('Carregando resumo comercial')).toBeInTheDocument();
    retry.reject(new Error('commercial still offline'));
    expect(await screen.findByText('Não foi possível carregar seu resumo comercial.')).toBeInTheDocument();
    expect(screen.queryByText('Meta mensal')).not.toBeInTheDocument();
    expect(mocks.getConsultantDashboard).toHaveBeenCalledTimes(2);
  });

  it('retries the routine section independently', async () => {
    const user = userEvent.setup();
    const retry = deferred<ReturnType<typeof appointment>[]>();
    mocks.listAppointments.mockRejectedValueOnce(new Error('routine offline')).mockReturnValueOnce(retry.promise);
    renderDashboard();

    expect(await screen.findByText('Não foi possível carregar sua rotina.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('Carregando rotina')).toBeInTheDocument();
    retry.resolve([]);
    expect(await screen.findByText('Nenhum compromisso futuro nos próximos 30 dias.')).toBeInTheDocument();
    expect(screen.getByText('Meta mensal')).toBeInTheDocument();
    expect(mocks.listAppointments).toHaveBeenCalledTimes(2);
  });
});
