import { apiPath } from './apiBase';
import { apiFetch } from './apiClient';

const API_BASE = apiPath('/api');

export interface ConsultantDashboardUser {
  id: string;
  name: string;
  role: string;
}

export interface ConsultantDashboardSales {
  commissionCents: number;
  eligibleOrderCount: number;
  monthlyCents: number;
  ticketAverageCents: number;
  todayCents: number;
  newCustomersCount?: number;
  newCustomersTarget?: number;
}

export interface ConsultantDashboardGoal {
  monthlyTargetCents: number;
  progressPercent: number;
}

export interface ConsultantDashboardCampaign {
  name: string;
  multiplier: number;
  description: string;
  targetCategory?: string | null;
  targetBrand?: string | null;
}

export interface ConsultantDashboard {
  goal: ConsultantDashboardGoal | null;
  sales: ConsultantDashboardSales;
  user: ConsultantDashboardUser;
  campaigns?: ConsultantDashboardCampaign[];
}

export class DashboardApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(message: string, code: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

interface DashboardApiErrorPayload {
  code?: string;
  error?: string;
  message?: string;
}

async function request<T>(path: string): Promise<T> {
  const response = await apiFetch(API_BASE + path);
  const payload: unknown = await response.json();

  if (!response.ok) {
    const error = payload as DashboardApiErrorPayload;
    throw new DashboardApiError(
      error.message ?? error.error ?? 'Não foi possível carregar os dados do dashboard.',
      error.code ?? 'REQUEST_FAILED',
      response.status,
    );
  }

  return payload as T;
}

export function getConsultantDashboard(consultantId: string): Promise<ConsultantDashboard> {
  const query = new URLSearchParams({ consultantId });

  return request<ConsultantDashboard>('/dashboard?' + query.toString());
}

export interface StoreDashboardProductMix {
  current: number;
  target: number;
  label: string;
}

export interface StoreDashboardRanking {
  name: string;
  sales: number;
  avatar: string;
}

export interface StoreDashboardCampaign {
  name: string;
  multiplier: number;
  description: string;
  targetCategory?: string | null;
  targetBrand?: string | null;
}

export interface StoreDashboardData {
  goals: {
    monthlyTotal: number;
    monthlyProgress: number;
    weeklyTotal: number;
    weeklyProgress: number;
    newCustomersCount: number;
    newCustomersTarget: number;
    ranking: StoreDashboardRanking[];
    productMix: Record<string, StoreDashboardProductMix>;
    campaigns: StoreDashboardCampaign[];
  };
  orders: unknown[];
}

export function getStoreDashboard(): Promise<StoreDashboardData> {
  return request<StoreDashboardData>('/dashboard');
}
