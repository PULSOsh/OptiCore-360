const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

export type GenerateLabelsInput =
  | { template: 'ARMACAO' | 'LENTE' | 'OS'; ids: string[] }
  | { template: 'PRECO'; items: { label: string; price: number }[] };

export async function generateLabelsPdf(input: GenerateLabelsInput): Promise<Blob> {
  const response = await fetch(`${API_URL}/labels/generate`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new ApiError(response.status, data.error ?? 'erro_desconhecido');
  }
  return response.blob();
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(response.status, data.error ?? 'erro_desconhecido');
  }

  return data as T;
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  read: boolean;
  createdAt: string;
}

export interface Campaign {
  id: string;
  unitId: string;
  name: string;
  channel: string;
  status: string;
  startDate?: string | null;
  endDate?: string | null;
  budget?: string | null;
  notes?: string | null;
  totalLeads: number;
  wonLeads: number;
  wonValue: number;
  createdAt: string;
}

export interface CreateCampaignInput {
  unitId: string;
  name: string;
  channel: string;
  startDate?: string;
  endDate?: string;
  budget?: number;
  notes?: string;
}

export interface Coupon {
  id: string;
  unitId: string;
  code: string;
  description?: string | null;
  discountType: string;
  discountValue: string;
  validFrom?: string | null;
  validUntil?: string | null;
  maxUses?: number | null;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
}

export interface CreateCouponInput {
  unitId: string;
  code: string;
  description?: string;
  discountType: string;
  discountValue: number;
  validFrom?: string;
  validUntil?: string;
  maxUses?: number;
}

export interface CashMovement {
  id: string;
  sessionId: string;
  type: string;
  amount: string;
  reason?: string | null;
  createdAt: string;
}

export interface CashSession {
  id: string;
  unitId: string;
  unit?: { name: string };
  status: string;
  openingAmount: string;
  openedAt: string;
  closedAt?: string | null;
  openedBy?: { name: string };
  closedBy?: { name: string } | null;
  movements?: CashMovement[];
  expectedByMethod?: Record<string, number> | null;
  countedByMethod?: Record<string, number> | null;
  divergenceTotal?: string | null;
  divergenceNotes?: string | null;
}

export interface Device {
  id: string;
  unitId: string;
  name: string;
  purpose: string;
  isActive: boolean;
  lastUsedAt: string | null;
  createdAt: string;
  revokedAt: string | null;
  createdBy?: { name: string };
}

export interface CreateDeviceInput {
  unitId: string;
  name: string;
  purpose?: string;
}

export interface DeviceCustomer {
  id: string;
  name: string;
  phone: string | null;
}

export interface DeviceSaleItemInput {
  description: string;
  quantity: number;
  unitPrice: number;
  discount?: number;
}

export interface DeviceSalePaymentInput {
  method: string;
  amount: number;
  installments?: number;
}

export interface CreateDeviceSaleInput {
  customerId: string;
  items: DeviceSaleItemInput[];
  payments?: DeviceSalePaymentInput[];
}

export interface InventoryCountItem {
  id: string;
  itemType: string;
  frameId: string | null;
  lensId: string | null;
  expectedQuantity: number;
  countedQuantity: number | null;
  divergence: number | null;
  scannedAt: string | null;
  frame?: Frame | null;
  lens?: Lens | null;
}

export interface InventoryCount {
  id: string;
  unitId: string;
  status: string;
  startedAt: string;
  finishedAt: string | null;
  approvedAt: string | null;
  notes: string | null;
  startedBy?: { name: string };
  approvedBy?: { name: string } | null;
  unit?: { name: string };
  items?: InventoryCountItem[];
  _count?: { items: number };
}

export interface CashResumoPorTipo {
  VENDA: { total: number; porMetodo: Record<string, number>; refunded: number; refundsPorMetodo: Record<string, number>; netTotal: number; cancelledCount?: number; cancelledAmount?: number };
  CONSERTO: { total: number; porMetodo: Record<string, number>; refunded: number; refundsPorMetodo: Record<string, number>; netTotal: number; cancelledCount?: number; cancelledAmount?: number };
}

export interface Task {
  id: string;
  unitId: string;
  title: string;
  description?: string | null;
  status: string;
  dueDate?: string | null;
  assignedTo?: { id: string; name: string } | null;
  createdBy: { id: string; name: string };
  customer?: { id: string; name: string } | null;
  createdAt: string;
}

export interface CreateTaskInput {
  unitId: string;
  title: string;
  description?: string;
  dueDate?: string;
  assignedToUserId?: string;
  customerId?: string;
}

export interface CrediarioCustomer {
  id: string;
  name: string;
  creditBlocked: boolean;
  exposure: number;
  risk: string;
}

export interface CrediarioInstallment {
  id: string;
  number: number;
  amount: number;
  dueDate: string;
  status: string;
  overdue: boolean;
}

export interface CrediarioDetail {
  creditBlocked: boolean;
  exposure: number;
  risk: string;
  openSales: {
    id: string;
    total: number;
    balance: number;
    dueDate: string | null;
    overdue: boolean;
    installments: CrediarioInstallment[];
  }[];
}

export interface RegisterInput {
  companyName: string;
  unitName: string;
  userName: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface MeResponse {
  user: { id: string; name: string; email: string; isSuperAdmin: boolean };
  tenant: { id: string; name: string; plan: string; status: string } | null;
  memberships: {
    unit: { id: string; name: string; type: string };
    role: { id: string; name: string };
    permissions: string[];
  }[];
  permissions: string[];
}

export interface Role {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
}

export interface TeamMembership {
  id: string;
  unit: { id: string; name: string };
  role: { id: string; name: string };
}

export interface TeamUser {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  memberships: TeamMembership[];
}

export interface InviteUserInput {
  name: string;
  email: string;
  unitId: string;
  roleId: string;
}

export interface FrameTransfer {
  id: string;
  frameId: string;
  fromUnitId: string;
  toUnitId: string;
  status: string;
  notes: string | null;
  createdAt: string;
  receivedAt: string | null;
  fromUnit?: { id: string; name: string };
  toUnit?: { id: string; name: string };
  frame?: { id: string; brand: string; code: string };
}

export interface Unit {
  id: string;
  name: string;
  type: string;
  isActive: boolean;
  createdAt: string;
}

export interface CreateUnitInput {
  name: string;
  type: string;
}

export interface AdminTenant {
  id: string;
  name: string;
  plan: string;
  status: string;
  trialEndsAt: string | null;
  createdAt: string;
  userCount: number;
  unitCount: number;
  customerCount: number;
  prescriptionCount: number;
  frameCount: number;
  lensCount: number;
  saleCount: number;
  serviceOrderCount: number;
}

export interface AdminSummary {
  totalTenants: number;
  activeTenants: number;
  trialTenants: number;
  totalUsers: number;
  totalCustomers: number;
  totalSales: number;
  totalServiceOrders: number;
}

export interface AdminOverview {
  summary: AdminSummary;
  tenants: AdminTenant[];
}

export interface Customer {
  id: string;
  unitId: string;
  name: string;
  cpf: string | null;
  birthDate: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  isActive: boolean;
  personalDataConsent: string;
  clinicalDataConsent: string;
  marketingConsent: string;
  createdAt: string;
}

export interface Dependent {
  id: string;
  name: string;
  birthDate: string | null;
  relationship: string | null;
}

export interface Prescription {
  id: string;
  archivedAt?: string | null;
  supersedesId?: string | null;
  professionalName: string | null;
  issuedAt: string;
  expiresAt: string | null;
  notes: string | null;
  createdAt: string;
  odSpherical: string | null;
  odCylinder: string | null;
  odAxis: number | null;
  odAddition: string | null;
  odPrism: string | null;
  odPrismBase: string | null;
  oeSpherical: string | null;
  oeCylinder: string | null;
  oeAxis: number | null;
  oeAddition: string | null;
  oePrism: string | null;
  oePrismBase: string | null;
}

export interface CustomerDetail extends Customer {
  dependents: Dependent[];
  prescriptions: Prescription[];
}

export interface CreateCustomerInput {
  unitId: string;
  name: string;
  cpf?: string;
  birthDate?: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
}

export interface ListCustomerFilters {
  search?: string;
  status?: 'active' | 'archived' | 'all';
  sort?: 'recent' | 'oldest' | 'name_asc' | 'name_desc';
  unitId?: string;
  createdFrom?: string;
  createdTo?: string;
}

export type UpdateCustomerInput = Partial<Omit<CreateCustomerInput, 'unitId'>>;

export interface EyeInput {
  spherical?: number;
  cylinder?: number;
  axis?: number;
  addition?: number;
  prism?: number;
  prismBase?: string;
}

export interface CreatePrescriptionInput {
  professionalName?: string;
  issuedAt: string;
  expiresAt?: string;
  notes?: string;
  od?: EyeInput;
  oe?: EyeInput;
}

export interface Measurement {
  id: string;
  tenantId: string;
  customerId: string;
  frameId: string | null;
  dnpOd: string | null;
  dnpOe: string | null;
  dnpBinocular: string | null;
  alturaOd: string | null;
  alturaOe: string | null;
  aro: string | null;
  ponte: string | null;
  diagonalMaior: string | null;
  distanciaVertice: string | null;
  anguloPantoscopico: string | null;
  notes: string | null;
  createdAt: string;
  frame?: Frame | null;
}

export interface CreateMeasurementInput {
  frameId?: string;
  dnpOd?: number;
  dnpOe?: number;
  dnpBinocular?: number;
  alturaOd?: number;
  alturaOe?: number;
  aro?: number;
  ponte?: number;
  diagonalMaior?: number;
  distanciaVertice?: number;
  anguloPantoscopico?: number;
  notes?: string;
}

export interface Frame {
  id: string;
  unitId: string;
  code: string;
  brand: string;
  model: string | null;
  material: string;
  color: string | null;
  price: string | null;
  aro: string | null;
  ponte: string | null;
  diagonalMaior: string | null;
  status: string;
  location: string | null;
  notes: string | null;
  createdAt: string;
}

export interface UpdateFrameInput {
  brand?: string;
  model?: string;
  material?: string;
  color?: string;
  price?: number;
  aro?: number;
  ponte?: number;
  diagonalMaior?: number;
  location?: string;
  notes?: string;
}

export interface CreateFrameInput {
  unitId: string;
  code: string;
  brand: string;
  model?: string;
  material?: string;
  color?: string;
  price?: number;
  aro?: number;
  ponte?: number;
  diagonalMaior?: number;
  status?: string;
  location?: string;
  notes?: string;
}

export interface Lens {
  id: string;
  manufacturer: string;
  line: string;
  design: string;
  material: string | null;
  price: string | null;
  refractiveIndex: string | null;
  treatments: string[];
  rangeSphericalMin: string | null;
  rangeSphericalMax: string | null;
  rangeCylinderMin: string | null;
  rangeCylinderMax: string | null;
  notes: string | null;
  createdAt: string;
}

export interface CreateLensInput {
  manufacturer: string;
  line: string;
  design?: string;
  material?: string;
  price?: number;
  refractiveIndex?: number;
  treatments?: string[];
  rangeSphericalMin?: number;
  rangeSphericalMax?: number;
  rangeCylinderMin?: number;
  rangeCylinderMax?: number;
  notes?: string;
}

export type UpdateLensInput = Partial<CreateLensInput> & { isActive?: boolean };

export interface CompatibilityResult {
  score: number;
  notes: string[];
  warnings: string[];
}

export interface BudgetItem {
  id: string;
  description: string;
  frameId: string | null;
  lensId: string | null;
  quantity: number;
  unitPrice: string;
  discount: string;
  frame?: Frame | null;
  lens?: Lens | null;
}

export interface Budget {
  id: string;
  customerId: string;
  prescriptionId: string | null;
  status: string;
  version: number;
  validUntil: string | null;
  notes: string | null;
  createdAt: string;
  items: BudgetItem[];
  total: number;
}

export interface CreateBudgetItemInput {
  description: string;
  frameId?: string;
  lensId?: string;
  quantity?: number;
  unitPrice: number;
  discount?: number;
}

export interface CreateBudgetInput {
  prescriptionId?: string;
  validUntil?: string;
  notes?: string;
  items: CreateBudgetItemInput[];
}

export interface SaleItem {
  id: string;
  description: string;
  frameId: string | null;
  lensId: string | null;
  quantity: number;
  unitPrice: string;
  discount: string;
  frame?: Frame | null;
  lens?: Lens | null;
  measurement?: Measurement | null;
}

export interface SalePayment {
  id: string;
  method: string;
  amount: string;
  installments: number;
  notes: string | null;
  createdAt: string;
}

export interface Installment {
  id: string;
  saleId: string;
  paymentId: string;
  number: number;
  amount: string;
  dueDate: string;
  status: string;
  paidAt: string | null;
}

export interface Sale {
  id: string;
  unitId: string;
  customerId: string;
  budgetId: string | null;
  status: string;
  type: string;
  notes: string | null;
  saleDate: string;
  createdAt: string;
  items: SaleItem[];
  payments: SalePayment[];
  installments: Installment[];
  total: number;
  paid: number;
  balance: number;
  customer?: { id: string; name: string } | null;
  soldBy?: { id: string; name: string } | null;
}

export interface CreatePaymentInput {
  method: string;
  amount: number;
  installments?: number;
  notes?: string;
  /** Vencimento da 1a parcela — so relevante quando method = 'CREDIARIO'. */
  firstInstallmentDueDate?: string;
}

export interface PayInstallmentInput {
  method: string;
  amount?: number;
  notes?: string;
}

export interface ConvertBudgetInput {
  payments?: CreatePaymentInput[];
  saleDate?: string;
}

export interface OperationsHealth {
  generatedAt: string;
  cash: { open: number; requiringAttention: number };
  serviceOrders: {
    open: number;
    overdue: number;
    withoutDeadline: number;
    overdueItems: Array<{
      id: string;
      status: string;
      workflow: string;
      expectedDate: string | null;
      customer: { name: string };
      unit: { name: string };
    }>;
  };
  customers: { withoutPhone: number; withoutConsent: number };
  sales: { openOrPartial: number };
}

export interface CreateSaleItemInput {
  description: string;
  frameId?: string;
  lensId?: string;
  quantity?: number;
  unitPrice: number;
  discount?: number;
  measurement?: CreateMeasurementInput;
}

export interface CreateDirectSaleInput {
  type?: 'VENDA' | 'CONSERTO';
  items: CreateSaleItemInput[];
  payments?: CreatePaymentInput[];
  couponCode?: string;
  dueDate?: string;
  saleDate?: string;
}

export interface ListSalesFilters {
  type?: 'VENDA' | 'CONSERTO';
  unitId?: string;
  search?: string;
  from?: string;
  to?: string;
  sellerId?: string;
}

export interface Lead {
  id: string;
  unitId: string;
  customerId: string | null;
  name: string;
  phone: string | null;
  email: string | null;
  source: string;
  stage: string;
  estimatedValue: string | null;
  notes: string | null;
  lostReason: string | null;
  createdAt: string;
  customer?: { id: string; name: string } | null;
}

export interface CreateLeadInput {
  unitId: string;
  customerId?: string;
  name: string;
  phone?: string;
  email?: string;
  source?: string;
  estimatedValue?: number;
  notes?: string;
}

export type LeadImportRow = Record<string, string>;

export interface LeadImportInput {
  unitId: string;
  stage?: string;
  source?: string;
  rows: LeadImportRow[];
}

export interface LeadImportPreviewRow {
  [key: string]: string | number | boolean | string[] | undefined;
  rowNumber?: number;
  valid?: boolean;
  errors?: string[];
}

export interface LeadImportPreview {
  total: number;
  valid: number;
  invalid: number;
  duplicates?: number;
  rows: LeadImportPreviewRow[];
}

export interface LeadImportResult {
  batchId: string;
  created: number;
  skipped: number;
  invalid: number;
  errors?: { row?: number; message: string }[];
}

export interface ServiceOrderItem {
  id: string;
  reference: string | null;
  description: string;
  quantity: number;
  netAmount: number | null;
}

export interface ServiceOrder {
  id: string;
  tenantId: string;
  unitId: string;
  customerId: string;
  saleId: string | null;
  frameId: string | null;
  measurementId: string | null;
  source: string;
  sourceRecordId: string | null;
  status: string;
  workflow: string;
  openedAt: string | null;
  expectedDate: string | null;
  deliveredAt: string | null;
  totalAmount: number | null;
  netAmount: number | null;
  advanceAmount: number | null;
  receivableAmount: number | null;
  professional: string | null;
  laboratory: string | null;
  drawer: string | null;
  notes: string | null;
  brokenPart: string | null;
  resolutionNotes: string | null;
  archivedAt: string | null;
  createdAt: string;
  items?: ServiceOrderItem[];
  sale?: { id: string; type: string; status: string; notes: string | null; items: SaleItem[]; payments?: SalePayment[] } | null;
  customer?: { id: string; name: string; phone?: string | null; email?: string | null };
  prescription?: Prescription | null;
  frame?: Frame | null;
  measurement?: Measurement | null;
}

export interface UpdateServiceOrderInput {
  notes?: string | null;
  resolutionNotes?: string | null;
  brokenPart?: string | null;
  laboratory?: string | null;
  professional?: string | null;
  drawer?: string | null;
  expectedDate?: string | null;
}

export interface CreateServiceOrderInput {
  expectedDate?: string;
  notes?: string;
  brokenPart?: string;
}

export interface CreateManufacturingSheetInput {
  prescriptionId: string;
  frameId: string;
  measurementId: string;
  saleId?: string;
  expectedDate: string;
  notes?: string;
}

export interface UpdateManufacturingSheetInput {
  prescriptionId: string;
  frameId: string;
  measurementId: string;
  saleId?: string | null;
  expectedDate?: string | null;
  notes?: string | null;
}

export interface Warranty {
  id: string;
  saleId: string;
  type: string;
  status: string;
  description: string;
  resolution: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId: string | null;
  unitId: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface CreateWarrantyInput {
  type: string;
  description: string;
}

export interface LoyaltyTransaction {
  id: string;
  type: string;
  points: number;
  reason: string | null;
  createdAt: string;
}

export interface LoyaltyInfo {
  pointsBalance: number;
  transactions: LoyaltyTransaction[];
}

export interface CommissionRule {
  roleId: string;
  roleName: string;
  percentage: string | null;
}

export interface CommissionEntry {
  userId: string;
  userName: string;
  salesTotal: number;
  commission: number;
}

export interface SalesGoalProgress {
  unitId: string;
  unitName: string;
  year: number;
  month: number;
  targetAmount: number;
  achievedAmount: number;
  hasGoal: boolean;
}

export interface UpsertSalesGoalInput {
  unitId: string;
  year: number;
  month: number;
  targetAmount: number;
  notes?: string;
}

export interface Expense {
  id: string;
  unitId: string;
  description: string;
  category: string | null;
  amount: string;
  dueDate: string | null;
  paidAt: string | null;
  status: string;
  notes: string | null;
  createdAt: string;
}

export interface CreateExpenseInput {
  unitId: string;
  description: string;
  category?: string;
  amount: number;
  dueDate?: string;
  notes?: string;
}

export interface FinanceSummary {
  period: { month: string; unitId: string | null };
  revenueThisMonth: number;
  receivedThisMonth: number;
  refundsThisMonth: number;
  netReceivedThisMonth: number;
  expensesPaidThisMonth: number;
  netThisMonth: number;
  receivableOutstanding: number;
  payablePending: number;
  salesCountThisMonth: number;
  operationsCountThisMonth: number;
  paymentExceptions: { count: number; amount: number };
  byType: {
    VENDA: { revenue: number; received: number; refunded: number; receivedFromPeriod: number; receivedFromOtherPeriods: number; receivedFromCancelled: number; salesCount: number };
    CONSERTO: { revenue: number; received: number; refunded: number; receivedFromPeriod: number; receivedFromOtherPeriods: number; receivedFromCancelled: number; salesCount: number };
  };
}

export interface FinanceSummaryFilters {
  month?: string;
  unitId?: string;
}

export type ReconciliationStatus = 'PENDENTE' | 'CONCILIADO';
export type RefundKind = 'ESTORNO' | 'DEVOLUCAO';
export type RefundablePaymentMethod = 'DINHEIRO' | 'CARTAO_CREDITO' | 'CARTAO_DEBITO' | 'PIX' | 'BOLETO';

export interface ReconciliationState {
  status: ReconciliationStatus;
  at: string | null;
  reference: string | null;
  byUserId: string | null;
}

export interface PaymentRefund {
  id: string;
  paymentId: string;
  unitId: string;
  saleId: string | null;
  saleType: 'VENDA' | 'CONSERTO' | null;
  saleStatus: string | null;
  amount: number;
  method: RefundablePaymentMethod;
  kind: RefundKind;
  occurredAt: string;
  createdAt: string;
  reason: string;
  reference: string | null;
  createdByUserId: string;
  status: 'ATIVO' | 'ANULADO';
  reconciledAt: string | null;
  reconciliationReference: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  reconciliation: ReconciliationState;
  void: { at: string; reason: string | null; byUserId: string | null } | null;
}

export interface ReconciliationPayment {
  id: string;
  saleId: string;
  unitId: string;
  saleType: 'VENDA' | 'CONSERTO';
  saleStatus: string;
  method: RefundablePaymentMethod;
  amount: number;
  createdAt: string;
  sale: { id: string; status: string; type: 'VENDA' | 'CONSERTO'; saleDate: string; customer: { name: string } };
  reconciledAt: string | null;
  reconciliationReference: string | null;
  reconciliation: ReconciliationState;
  activeRefundAmount: number;
  remainingRefundable: number;
  activeRefundedAmount: number;
  remainingRefundableAmount: number;
  refunds: PaymentRefund[];
}

export interface FinanceReconciliationFilters {
  mode?: 'month' | 'unresolved';
  month?: string;
  unitId?: string;
  limit?: number;
  offset?: number;
}

export interface FinanceReconciliation {
  period: {
    mode: 'month' | 'unresolved';
    month: string | null;
    unitId: string | null;
    timeZone: string;
    refundDateBasis: 'createdAt';
  };
  totalCount: number;
  totalCountIsExact?: boolean;
  pagination: { limit: number; offset: number; paymentTotalCount: number; refundTotalCount: number; truncated?: boolean; scanLimit?: number };
  payments: ReconciliationPayment[];
  refunds: PaymentRefund[];
  summary: { paymentsRegistered: number; refundsRegisteredActive: number; netRegistered: number } | null;
}

export interface RegisterPaymentRefundInput {
  idempotencyKey: string;
  amount: number;
  method: RefundablePaymentMethod;
  kind: RefundKind;
  occurredAt: string;
  reason: string;
  reference: string;
}

export interface BiDashboardFilters {
  from?: string;
  to?: string;
  focusDate?: string;
  unitId?: string;
}

export interface BiTrendPoint {
  key: string;
  label: string;
  revenue: number;
  goalRevenue: number;
  received: number;
  refunds: number;
  netReceived: number;
  expenses: number;
  purchases: number;
  salesCount: number;
  estimatedResult: number;
}

export interface BiUnitMetric {
  unitId: string;
  unitName: string;
  revenue: number;
  goalRevenue: number;
  received: number;
  refunds: number;
  netReceived: number;
  expenses: number;
  purchases: number;
  pendingExpenses: number;
  salesCount: number;
  target: number;
  estimatedResult: number;
  cashResult: number;
  averageTicket: number;
  achievementPercent: number | null;
  marginPercent: number | null;
  newCustomers: number;
  activeCustomers: number;
  serviceOrders: number;
  newLeads: number;
  wonLeads: number;
  stockAlerts: number;
}

export interface BiDashboard {
  period: { from: string; to: string };
  focusDate: string;
  selectedUnitId: string | null;
  units: { id: string; name: string; type: string }[];
  summary: {
    revenue: number;
    goalRevenue: number;
    received: number;
    refunds: number;
    netReceived: number;
    expenses: number;
    purchases: number;
    pendingExpenses: number;
    salesCount: number;
    target: number;
    estimatedResult: number;
    cashResult: number;
    averageTicket: number;
    achievementPercent: number | null;
    marginPercent: number | null;
    newCustomers: number;
    activeCustomers: number;
    serviceOrders: number;
    newLeads: number;
    wonLeads: number;
    stockAlerts: number;
  };
  trend: BiTrendPoint[];
  unitMetrics: BiUnitMetric[];
  sellers: { userId: string | null; userName: string; total: number; salesCount: number }[];
  salesByType: { type: string; total: number; salesCount: number }[];
  topProducts: { description: string; quantity: number; total: number }[];
  expenseCategories: { category: string; total: number }[];
  serviceOrderStatuses: { status: string; total: number }[];
  leads: { total: number; won: number; estimatedValue: number; wonEstimatedValue: number };
  customers: { new: number; active: number; existing: number };
  receivables: {
    overdue: number;
    dueIn7Days: number;
    dueIn8To30Days: number;
    dueAfter30Days: number;
    withoutDueDate: number;
    total: number;
    items: { customerName: string; unitName: string; saleDate: string; dueDate: string | null; balance: number; daysUntilDue: number | null }[];
  };
  lowStock: { unitId: string; unitName: string; quantity: number; label: string }[];
  today: {
    date: string;
    revenue: number;
    received: number;
    refunds: number;
    netReceived: number;
    salesCount: number;
    averageTicket: number;
    opticalRevenue: number;
    opticalSalesCount: number;
    opticalAverageTicket: number;
    serviceOrders: number;
    peakHour: { hour: number; label: string; revenue: number; salesCount: number } | null;
    opticalPeakHour: { hour: number; label: string; revenue: number; salesCount: number; opticalRevenue: number; opticalSalesCount: number } | null;
    byHour: { hour: number; label: string; revenue: number; salesCount: number; opticalRevenue: number; opticalSalesCount: number }[];
    topProducts: { description: string; quantity: number; total: number }[];
    opticalTopProducts: { description: string; quantity: number; total: number }[];
  };
  dailyPerformance: { date: string; revenue: number; salesCount: number; opticalRevenue: number; opticalSalesCount: number }[];
  weekdayPerformance: { weekday: number; label: string; revenue: number; salesCount: number; opticalRevenue: number; opticalSalesCount: number }[];
  hourPerformance: { hour: number; label: string; revenue: number; salesCount: number; opticalRevenue: number; opticalSalesCount: number }[];
  activityNote: string;
  paymentMix: { method: string; total: number }[];
  paymentExceptions: { count: number; amount: number };
  dataQuality: { estimatedMargin: boolean; note: string };
}

export interface PurchaseOrderItem {
  id: string;
  lensId: string;
  quantity: number;
  unitCost: string;
  lens?: Lens;
}

export interface PurchaseOrder {
  id: string;
  unitId: string;
  supplierId: string;
  status: string;
  notes: string | null;
  receivedAt: string | null;
  createdAt: string;
  supplier?: { id: string; name: string };
  items: PurchaseOrderItem[];
}

export interface CreatePurchaseOrderItemInput {
  lensId: string;
  quantity: number;
  unitCost: number;
}

export interface CreatePurchaseOrderInput {
  unitId: string;
  supplierName: string;
  notes?: string;
  items: CreatePurchaseOrderItemInput[];
}

export interface LensStock {
  id: string;
  unitId: string;
  lensId: string;
  quantity: number;
  updatedAt: string;
  unit?: { id: string; name: string };
}

export interface StockMovementRecord {
  id: string;
  unitId: string;
  lensId: string;
  type: string;
  quantity: number;
  reason: string | null;
  createdAt: string;
  unit?: { id: string; name: string };
}

export interface CreateStockMovementInput {
  unitId: string;
  type: string;
  quantity: number;
  reason?: string;
}

export interface CreateLeadFromCustomerInput {
  customerId: string;
  campaignId?: string;
  source?: string;
  estimatedValue?: number;
  notes?: string;
}

export interface UpdateLeadInput {
  stage?: string;
  name?: string;
  phone?: string;
  email?: string;
  estimatedValue?: number;
  notes?: string;
  lostReason?: string;
}

export const api = {
  generateLabelsPdf,

  getOperationsHealth: () => request<OperationsHealth>('/operations/health'),

  register: (input: RegisterInput) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(input) }),
  login: (input: LoginInput) => request('/auth/login', { method: 'POST', body: JSON.stringify(input) }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request<MeResponse>('/auth/me'),

  listCustomers: (search?: string) =>
    request<{ customers: Customer[] }>(`/customers${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  listCustomersFiltered: (filters: ListCustomerFilters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    const query = params.toString();
    return request<{ customers: Customer[]; total: number }>(`/customers${query ? `?${query}` : ''}`);
  },
  createCustomer: (input: CreateCustomerInput) =>
    request<{ customer: Customer }>('/customers', { method: 'POST', body: JSON.stringify(input) }),
  getCustomer: (id: string) => request<{ customer: CustomerDetail }>(`/customers/${id}`),
  updateCustomer: (id: string, input: UpdateCustomerInput) =>
    request<{ customer: Customer }>(`/customers/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  archiveCustomer: (id: string, archived: boolean) =>
    request<{ customer: Customer }>(`/customers/${id}/archive`, {
      method: 'PATCH', body: JSON.stringify({ archived }),
    }),


  createPrescription: (customerId: string, input: CreatePrescriptionInput) =>
    request<{ prescription: Prescription }>(`/customers/${customerId}/prescriptions`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updatePrescription: (id: string, input: Partial<CreatePrescriptionInput>) =>
    request<{ prescription: Prescription; versioned?: boolean }>(`/prescriptions/${id}`, {
      method: 'PATCH', body: JSON.stringify(input),
    }),
  archivePrescription: (id: string, archived: boolean) =>
    request<{ prescription: Prescription }>(`/prescriptions/${id}/archive`, {
      method: 'PATCH', body: JSON.stringify({ archived }),
    }),
  deletePrescription: (id: string) =>
    request<{ deleted: boolean }>(`/prescriptions/${id}`, { method: 'DELETE' }),


  listMeasurements: (customerId: string) =>
    request<{ measurements: Measurement[] }>(`/customers/${customerId}/measurements`),
  createMeasurement: (customerId: string, input: CreateMeasurementInput) =>
    request<{ measurement: Measurement }>(`/customers/${customerId}/measurements`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updateMeasurement: (id: string, input: Partial<CreateMeasurementInput>) =>
    request<{ measurement: Measurement }>(`/measurements/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
  deleteMeasurement: (id: string) => request<{ deleted: boolean }>(`/measurements/${id}`, { method: 'DELETE' }),

  listFrames: (search?: string) =>
    request<{ frames: Frame[] }>(`/frames${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  createFrame: (input: CreateFrameInput) =>
    request<{ frame: Frame }>('/frames', { method: 'POST', body: JSON.stringify(input) }),
  getFrame: (id: string) => request<{ frame: Frame }>(`/frames/${id}`),
  updateFrame: (id: string, input: UpdateFrameInput) =>
    request<{ frame: Frame }>(`/frames/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  updateFrameStatus: (id: string, status: string) =>
    request<{ frame: Frame }>(`/frames/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  listFrameTransfers: () => request<{ transfers: FrameTransfer[] }>('/frame-transfers'),
  createFrameTransfer: (frameId: string, toUnitId: string, notes?: string) =>
    request<{ transfer: FrameTransfer }>(`/frames/${frameId}/transfers`, {
      method: 'POST',
      body: JSON.stringify({ toUnitId, notes }),
    }),
  receiveFrameTransfer: (id: string) =>
    request<{ transfer: FrameTransfer }>(`/frame-transfers/${id}/receive`, { method: 'PATCH', body: '{}' }),
  cancelFrameTransfer: (id: string) =>
    request<{ transfer: FrameTransfer }>(`/frame-transfers/${id}/cancel`, { method: 'PATCH', body: '{}' }),

  listLenses: (search?: string) =>
    request<{ lenses: Lens[] }>(`/lenses${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  createLens: (input: CreateLensInput) =>
    request<{ lens: Lens }>('/lenses', { method: 'POST', body: JSON.stringify(input) }),
  getLens: (id: string) => request<{ lens: Lens }>(`/lenses/${id}`),
  updateLens: (id: string, input: UpdateLensInput) =>
    request<{ lens: Lens }>(`/lenses/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),

  checkCompatibility: (input: { prescriptionId: string; lensId?: string; frameId?: string; measurementId?: string }) =>
    request<{ result: CompatibilityResult }>('/compatibility/check', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  listBudgets: (customerId: string) => request<{ budgets: Budget[] }>(`/customers/${customerId}/budgets`),
  createBudget: (customerId: string, input: CreateBudgetInput) =>
    request<{ budget: Budget }>(`/customers/${customerId}/budgets`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updateBudgetStatus: (budgetId: string, status: string) =>
    request<{ budget: Budget }>(`/budgets/${budgetId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  listSales: (customerId: string) => request<{ sales: Sale[] }>(`/customers/${customerId}/sales`),
  listAllSales: (filters: ListSalesFilters = {}) => {
    const params = new URLSearchParams();
    if (filters.type) params.set('type', filters.type);
    if (filters.unitId) params.set('unitId', filters.unitId);
    if (filters.search) params.set('search', filters.search);
    if (filters.from) params.set('from', filters.from);
    if (filters.to) params.set('to', filters.to);
    if (filters.sellerId) params.set('sellerId', filters.sellerId);
    const query = params.toString();
    return request<{ sales: Sale[]; totalCount: number }>(`/sales${query ? `?${query}` : ''}`);
  },
  getSale: (id: string) => request<{ sale: Sale }>(`/sales/${id}`),
  updateSaleDate: (saleId: string, saleDate: string) =>
    request<{ sale: Sale }>(`/sales/${saleId}/date`, {
      method: 'PATCH',
      body: JSON.stringify({ saleDate }),
    }),
  createDirectSale: (customerId: string, input: CreateDirectSaleInput) =>
    request<{ sale: Sale }>(`/customers/${customerId}/sales`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  convertBudgetToSale: (budgetId: string, input: ConvertBudgetInput = {}) =>
    request<{ sale: Sale }>(`/budgets/${budgetId}/convert`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  addSalePayment: (saleId: string, input: CreatePaymentInput) =>
    request<{ sale: Sale }>(`/sales/${saleId}/payments`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  payInstallment: (installmentId: string, input: PayInstallmentInput) =>
    request<{ sale: Sale }>(`/installments/${installmentId}/pay`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
  cancelSale: (saleId: string) =>
    request<{ sale: Sale }>(`/sales/${saleId}/cancel`, { method: 'PATCH', body: '{}' }),

  listLeads: () => request<{ leads: Lead[] }>('/leads'),
  listCustomerLeads: (customerId: string) => request<{ leads: Lead[] }>(`/customers/${customerId}/leads`),
  createLead: (input: CreateLeadInput) =>
    request<{ lead: Lead }>('/leads', { method: 'POST', body: JSON.stringify(input) }),
  previewLeadImport: (input: LeadImportInput) =>
    request<LeadImportPreview>('/leads/import/preview', { method: 'POST', body: JSON.stringify(input) }),
  importLeads: (input: LeadImportInput) =>
    request<LeadImportResult>('/leads/import', { method: 'POST', body: JSON.stringify(input) }),
  createLeadFromCustomer: (input: CreateLeadFromCustomerInput) =>
    request<{ lead: Lead }>('/leads/from-customer', { method: 'POST', body: JSON.stringify(input) }),
  updateLead: (id: string, input: UpdateLeadInput) =>
    request<{ lead: Lead }>(`/leads/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  convertLead: (id: string) => request<{ lead: Lead }>(`/leads/${id}/convert`, { method: 'POST', body: '{}' }),

  listAllServiceOrders: (workflow?: 'MONTAGEM' | 'CONSERTO') =>
    request<{ serviceOrders: ServiceOrder[] }>(`/service-orders${workflow ? `?workflow=${workflow}` : ''}`),
  listServiceOrders: (customerId: string) =>
    request<{ serviceOrders: ServiceOrder[] }>(`/customers/${customerId}/service-orders`),
  getServiceOrder: (id: string) => request<{ serviceOrder: ServiceOrder }>(`/service-orders/${id}`),
  createServiceOrder: (saleId: string, input: CreateServiceOrderInput = {}) =>
    request<{ serviceOrder: ServiceOrder }>(`/sales/${saleId}/service-orders`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  createManufacturingSheet: (customerId: string, input: CreateManufacturingSheetInput) =>
    request<{ serviceOrder: ServiceOrder }>(`/customers/${customerId}/manufacturing-sheets`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updateManufacturingSheet: (id: string, input: UpdateManufacturingSheetInput) =>
    request<{ serviceOrder: ServiceOrder }>(`/service-orders/${id}/manufacturing-sheet`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
  archiveManufacturingSheet: (id: string, archived: boolean) =>
    request<{ serviceOrder: ServiceOrder }>(`/service-orders/${id}/manufacturing-sheet/archive`, {
      method: 'PATCH',
      body: JSON.stringify({ archived }),
    }),
  deleteManufacturingSheet: (id: string) =>
    request<{ deleted: boolean }>(`/service-orders/${id}/manufacturing-sheet`, { method: 'DELETE' }),
  updateServiceOrderStatus: (id: string, status: string) =>
    request<{ serviceOrder: ServiceOrder }>(`/service-orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  updateServiceOrder: (id: string, input: UpdateServiceOrderInput) =>
    request<{ serviceOrder: ServiceOrder }>(`/service-orders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  listAuditLogs: (filters: { entity?: string; entityId?: string } = {}) => {
    const params = new URLSearchParams();
    if (filters.entity) params.set('entity', filters.entity);
    if (filters.entityId) params.set('entityId', filters.entityId);
    const query = params.toString();
    return request<{ logs: AuditLog[] }>(`/audit-logs${query ? `?${query}` : ''}`);
  },

  listAdminTenants: () => request<AdminOverview>('/admin/tenants'),
  updateAdminTenantStatus: (id: string, status: string) =>
    request<{ tenant: unknown }>(`/admin/tenants/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  listUnits: () => request<{ units: Unit[] }>('/units'),
  createUnit: (input: CreateUnitInput) =>
    request<{ unit: Unit }>('/units', { method: 'POST', body: JSON.stringify(input) }),

  listRoles: () => request<{ roles: Role[] }>('/roles'),
  listUsers: () => request<{ users: TeamUser[] }>('/users'),
  inviteUser: (input: InviteUserInput) =>
    request<{ user: { id: string; name: string; email: string } }>('/users', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updateUser: (id: string, input: { name?: string; isActive?: boolean }) =>
    request<{ user: TeamUser }>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  addMembership: (userId: string, unitId: string, roleId: string) =>
    request<{ membership: TeamMembership }>(`/users/${userId}/memberships`, {
      method: 'POST',
      body: JSON.stringify({ unitId, roleId }),
    }),
  updateMembership: (membershipId: string, roleId: string) =>
    request<{ membership: TeamMembership }>(`/memberships/${membershipId}`, {
      method: 'PATCH',
      body: JSON.stringify({ roleId }),
    }),
  removeMembership: (membershipId: string) =>
    request<{ ok: boolean }>(`/memberships/${membershipId}`, { method: 'DELETE' }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean }>('/auth/password', {
      method: 'PATCH',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  listDevices: () => request<{ devices: Device[] }>('/devices'),
  createDevice: (input: CreateDeviceInput) =>
    request<{ device: Device; apiKey: string }>('/devices', { method: 'POST', body: JSON.stringify(input) }),
  revokeDevice: (id: string) =>
    request<{ device: { id: string; isActive: boolean } }>(`/devices/${id}/revoke`, { method: 'POST', body: '{}' }),

  updateTenantPlan: (plan: string) =>
    request<{ tenant: unknown }>('/tenant/plan', { method: 'PATCH', body: JSON.stringify({ plan }) }),

  listWarranties: (customerId: string) => request<{ warranties: Warranty[] }>(`/customers/${customerId}/warranties`),
  createWarranty: (saleId: string, input: CreateWarrantyInput) =>
    request<{ warranty: Warranty }>(`/sales/${saleId}/warranties`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updateWarrantyStatus: (id: string, status: string, resolution?: string) =>
    request<{ warranty: Warranty }>(`/warranties/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, resolution }),
    }),

  getLoyalty: (customerId: string) => request<LoyaltyInfo>(`/customers/${customerId}/loyalty`),
  redeemLoyaltyPoints: (customerId: string, points: number, reason?: string) =>
    request<{ pointsBalance: number }>(`/customers/${customerId}/loyalty/redeem`, {
      method: 'POST',
      body: JSON.stringify({ points, reason }),
    }),

  listCommissionRules: () => request<{ rules: CommissionRule[] }>('/commission-rules'),
  upsertCommissionRule: (roleId: string, percentage: number) =>
    request<{ rule: unknown }>('/commission-rules', { method: 'PUT', body: JSON.stringify({ roleId, percentage }) }),
  listCommissions: (year?: number, month?: number) =>
    request<{ commissions: CommissionEntry[] }>(
      `/commissions${year && month ? `?year=${year}&month=${month}` : ''}`,
    ),

  listSalesGoals: (year?: number, month?: number) =>
    request<{ goals: SalesGoalProgress[] }>(
      `/sales-goals${year && month ? `?year=${year}&month=${month}` : ''}`,
    ),
  upsertSalesGoal: (input: UpsertSalesGoalInput) =>
    request<{ goal: unknown }>('/sales-goals', { method: 'POST', body: JSON.stringify(input) }),

  listExpenses: () => request<{ expenses: Expense[] }>('/expenses'),
  createExpense: (input: CreateExpenseInput) =>
    request<{ expense: Expense }>('/expenses', { method: 'POST', body: JSON.stringify(input) }),
  updateExpenseStatus: (id: string, status: string) =>
    request<{ expense: Expense }>(`/expenses/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  listReceivables: () => request<{ receivables: Sale[] }>('/finance/receivables'),
  getFinanceSummary: (filters: FinanceSummaryFilters = {}) => {
    const params = new URLSearchParams();
    if (filters.month) params.set('month', filters.month);
    if (filters.unitId) params.set('unitId', filters.unitId);
    const query = params.toString();
    return request<FinanceSummary>(`/finance/summary${query ? `?${query}` : ''}`);
  },
  getFinanceReconciliation: (filters: FinanceReconciliationFilters = {}) => {
    const params = new URLSearchParams();
    if (filters.mode) params.set('mode', filters.mode);
    if (filters.month && filters.mode !== 'unresolved') params.set('month', filters.month);
    if (filters.unitId) params.set('unitId', filters.unitId);
    if (filters.limit !== undefined) params.set('limit', String(filters.limit));
    if (filters.offset !== undefined) params.set('offset', String(filters.offset));
    const query = params.toString();
    return request<FinanceReconciliation>(`/finance/reconciliation${query ? `?${query}` : ''}`);
  },
  registerPaymentRefund: (paymentId: string, input: RegisterPaymentRefundInput) =>
    request<{ refund: PaymentRefund; payment: Pick<ReconciliationPayment, 'id' | 'activeRefundAmount' | 'remainingRefundable'> }>(
      `/finance/payments/${encodeURIComponent(paymentId)}/refunds`, { method: 'POST', body: JSON.stringify(input) },
    ),
  reconcilePayment: (paymentId: string, reference: string) =>
    request<{ payment: ReconciliationPayment }>(`/finance/payments/${encodeURIComponent(paymentId)}/reconcile`, {
      method: 'POST', body: JSON.stringify({ reference }),
    }),
  reconcilePaymentRefund: (refundId: string, reference: string) =>
    request<{ refund: PaymentRefund }>(`/finance/refunds/${encodeURIComponent(refundId)}/reconcile`, {
      method: 'POST', body: JSON.stringify({ reference }),
    }),
  voidPaymentRefund: (refundId: string, reason: string) =>
    request<{ refund: PaymentRefund; payment: Pick<ReconciliationPayment, 'id' | 'activeRefundAmount' | 'remainingRefundable'> }>(
      `/finance/refunds/${encodeURIComponent(refundId)}/void`, { method: 'POST', body: JSON.stringify({ reason }) },
    ),
  getBiDashboard: (filters: BiDashboardFilters = {}) => {
    const params = new URLSearchParams();
    if (filters.from) params.set('from', filters.from);
    if (filters.to) params.set('to', filters.to);
    if (filters.focusDate) params.set('focusDate', filters.focusDate);
    if (filters.unitId) params.set('unitId', filters.unitId);
    const query = params.toString();
    return request<BiDashboard>(`/bi/dashboard${query ? `?${query}` : ''}`);
  },

  listPurchaseOrders: () => request<{ purchaseOrders: PurchaseOrder[] }>('/purchase-orders'),
  createPurchaseOrder: (input: CreatePurchaseOrderInput) =>
    request<{ purchaseOrder: PurchaseOrder }>('/purchase-orders', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updatePurchaseOrderStatus: (id: string, status: string) =>
    request<{ purchaseOrder: PurchaseOrder }>(`/purchase-orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  getLensStock: (lensId: string) =>
    request<{ stocks: LensStock[]; movements: StockMovementRecord[] }>(`/lenses/${lensId}/stock`),
  addStockMovement: (lensId: string, input: CreateStockMovementInput) =>
    request<{ stock: LensStock }>(`/lenses/${lensId}/stock/movements`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  listNotifications: () => request<{ notifications: Notification[] }>('/notifications'),
  markNotificationRead: (id: string) =>
    request<{ ok: boolean }>(`/notifications/${id}/read`, { method: 'PATCH', body: '{}' }),
  markAllNotificationsRead: () =>
    request<{ ok: boolean }>('/notifications/read-all', { method: 'PATCH', body: '{}' }),

  listCampaigns: () => request<{ campaigns: Campaign[] }>('/campaigns'),
  createCampaign: (input: CreateCampaignInput) =>
    request<{ campaign: Campaign }>('/campaigns', { method: 'POST', body: JSON.stringify(input) }),
  updateCampaignStatus: (id: string, status: string) =>
    request<{ campaign: Campaign }>(`/campaigns/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  listCoupons: () => request<{ coupons: Coupon[] }>('/coupons'),
  createCoupon: (input: CreateCouponInput) =>
    request<{ coupon: Coupon }>('/coupons', { method: 'POST', body: JSON.stringify(input) }),
  updateCouponStatus: (id: string, isActive: boolean) =>
    request<{ coupon: Coupon }>(`/coupons/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),

  listCashSessions: () => request<{ sessions: CashSession[] }>('/cash-sessions'),
  getCurrentCashSession: (unitId: string) =>
    request<{ session: CashSession | null; expectedByMethod?: Record<string, number>; resumoPorTipo?: CashResumoPorTipo }>(
      `/cash-sessions/current?unitId=${unitId}`,
    ),
  openCashSession: (unitId: string, openingAmount: number) =>
    request<{ session: CashSession }>('/cash-sessions/open', {
      method: 'POST',
      body: JSON.stringify({ unitId, openingAmount }),
    }),
  addCashMovement: (sessionId: string, type: string, amount: number, reason?: string) =>
    request<{ movement: CashMovement }>(`/cash-sessions/${sessionId}/movements`, {
      method: 'POST',
      body: JSON.stringify({ type, amount, reason }),
    }),
  closeCashSession: (sessionId: string, counted: { method: string; amount: number }[], notes?: string) =>
    request<{ session: CashSession; resumoPorTipo?: CashResumoPorTipo }>(`/cash-sessions/${sessionId}/close`, {
      method: 'PATCH',
      body: JSON.stringify({ counted, notes }),
    }),
  assistedCloseCashSession: (sessionId: string) =>
    request<{ session: CashSession }>(`/cash-sessions/${sessionId}/assisted-close`, {
      method: 'POST',
      body: JSON.stringify({ confirmation: true }),
    }),

  listTasks: () => request<{ tasks: Task[] }>('/tasks'),
  createTask: (input: CreateTaskInput) =>
    request<{ task: Task }>('/tasks', { method: 'POST', body: JSON.stringify(input) }),
  updateTaskStatus: (id: string, status: string) =>
    request<{ task: Task }>(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  listCrediarioCustomers: () => request<{ customers: CrediarioCustomer[] }>('/crediario/customers'),
  getCustomerCredit: (customerId: string) => request<CrediarioDetail>(`/customers/${customerId}/credit`),
  updateCustomerCredit: (customerId: string, input: { creditBlocked?: boolean }) =>
    request<{ creditBlocked: boolean }>(`/customers/${customerId}/credit`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  listInventoryCounts: () => request<{ inventoryCounts: InventoryCount[] }>('/inventory-counts'),
  startInventoryCount: (unitId: string, notes?: string) =>
    request<{ inventoryCount: InventoryCount }>('/inventory-counts', {
      method: 'POST',
      body: JSON.stringify({ unitId, notes }),
    }),
  getInventoryCount: (id: string) => request<{ inventoryCount: InventoryCount }>(`/inventory-counts/${id}`),
  scanInventoryItem: (inventoryCountId: string, code: string) =>
    request<{ item: InventoryCountItem }>(`/inventory-counts/${inventoryCountId}/scan`, {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  updateInventoryItem: (inventoryCountId: string, itemId: string, countedQuantity: number) =>
    request<{ item: InventoryCountItem }>(`/inventory-counts/${inventoryCountId}/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify({ countedQuantity }),
    }),
  finishInventoryCount: (id: string) =>
    request<{ inventoryCount: InventoryCount }>(`/inventory-counts/${id}/finish`, { method: 'PATCH', body: '{}' }),
  approveInventoryCount: (id: string, notes?: string) =>
    request<{ inventoryCount: InventoryCount }>(`/inventory-counts/${id}/approve`, {
      method: 'PATCH',
      body: JSON.stringify({ notes }),
    }),
};

// Cliente do PDV externo (terminal de conserto) — autentica por chave de dispositivo
// (header X-Device-Key), não por cookie de sessão de usuário.
export const deviceApi = {
  listCustomers: (apiKey: string, search?: string) =>
    request<{ customers: DeviceCustomer[] }>(
      `/device/customers${search ? `?search=${encodeURIComponent(search)}` : ''}`,
      { headers: { 'X-Device-Key': apiKey } },
    ),
  createCustomer: (apiKey: string, name: string, phone?: string) =>
    request<{ customer: DeviceCustomer }>('/device/customers', {
      method: 'POST',
      headers: { 'X-Device-Key': apiKey },
      body: JSON.stringify({ name, phone }),
    }),
  createSale: (apiKey: string, input: CreateDeviceSaleInput) =>
    request<{ sale: Sale; serviceOrder: ServiceOrder }>('/device/sales', {
      method: 'POST',
      headers: { 'X-Device-Key': apiKey },
      body: JSON.stringify(input),
    }),
};
