export interface PaginatedResult<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number; };
}

export interface PrescriptionEye {
  spherical: number;
  cylindrical: number;
  axis: number;
  addition: number;
}

export interface Prescription {
  id?: string;
  customerId?: string;
  date: string;
  doctor: string;
  expired: boolean;
  validUntil?: string | null;
  odSpherical: number;
  odCylindrical: number;
  odAxis: number;
  odAddition: number;
  oeSpherical: number;
  oeCylindrical: number;
  oeAxis: number;
  oeAddition: number;
}

export interface OrderFinancial {
  total: number;
}

export interface Order {
  id?: string;
  osNumber: string;
  customerId?: string;
  date: string;
  product: string;
  value: number;
  status: string;
  financial?: OrderFinancial;
  customer?: Customer;
}

export interface CustomerAddress {
  cep: string;
  number: string;
  street?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
}

export interface OpticalProfile {
  id?: string;
  currentLens?: string | null;
  preferredLens?: string | null;
  primaryUse?: string | null;
  sensitivity?: string | null;
  adaptation?: string | null;
  notes?: string | null;
}

export interface OpticalMeasurement {
  id: string;
  date: string;
  reference?: string | null;
  dnpOd?: number | null;
  dnpOe?: number | null;
  dp?: number | null;
  heightOd?: number | null;
  heightOe?: number | null;
  bridge?: number | null;
  vertexDistance?: number | null;
  notes?: string | null;
}

export interface CustomerOccurrence {
  id: string;
  type: string;
  title: string;
  description: string;
  date: string;
  responsibleName?: string | null;
}

export interface Appointment {
  id: string;
  title: string;
  date: string;
  type: string;
  status: string;
}

export interface TimelineEvent {
  id: string;
  type: string;
  title: string;
  summary: string;
  status?: string | null;
  responsibleName?: string | null;
  sourceType: string;
  sourceId: string;
  occurredAt: string;
}

export interface CustomerIndicators {
  lastPurchase: Order | null;
  lastPrescription: Prescription | null;
  currentGrade: Prescription | null;
  nextReturn: Appointment | null;
}

export interface CustomerTimeline {
  items: TimelineEvent[];
  nextCursor: string | null;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  cpf?: string | null;
  birthDate?: string | null;
  gender?: string | null;
  age?: number | null;
  tags: string[];
  preferences?: string | null;
  address?: CustomerAddress | null;
  opticalProfile?: OpticalProfile | null;
  prescriptions: Prescription[];
  orders: Order[];
  appointments?: Appointment[];
  measurements?: OpticalMeasurement[];
  occurrences?: CustomerOccurrence[];
  timelineEvents?: TimelineEvent[];
  indicators?: CustomerIndicators;
  timeline?: CustomerTimeline;
}

export const CALENDAR_EVENT_TYPE = {
  EXAM: 'exam',
  DELIVERY: 'delivery',
  FITTING: 'fitting',
  FOLLOWUP: 'followup',
} as const;

export type CalendarEventType = (typeof CALENDAR_EVENT_TYPE)[keyof typeof CALENDAR_EVENT_TYPE];

export interface CalendarEvent {
  date: string;
  time: string;
  type: CalendarEventType;
  title: string;
  notes: string;
}

export interface GoalRanking {
  name: string;
  sales: number;
}

export interface ProductMixItem {
  label: string;
  current: number;
  target: number;
}

export interface Campaign {
  name: string;
  description: string;
  multiplier: number;
}

export interface LostSale {
  reason: string;
  value: number;
  customer: string;
  date: string;
}

export interface Goals {
  monthlyTotal: number;
  monthlyProgress: number;
  weeklyTotal: number;
  weeklyProgress: number;
  productMix: Record<string, ProductMixItem>;
  campaigns: Campaign[];
  ranking: GoalRanking[];
  lostSales: LostSale[];
}

export interface DatabaseState {
  customers: Customer[];
  calendar: CalendarEvent[];
  goals: Goals;
  orders: Order[];
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
  existingCustomer?: Pick<Customer, 'id' | 'name'>;
}

export interface CreateCustomerResponse {
  customer: Customer;
  dossierUrl: string;
}

export interface CepAddressResponse {
  street?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
}

export interface CepLookupResponse {
  found: boolean;
  address?: CepAddressResponse;
  manualAllowed: boolean;
}
export const SALE_TYPE = {
  QUOTE: 'QUOTE',
  SALE: 'SALE',
} as const;

export type SaleType = (typeof SALE_TYPE)[keyof typeof SALE_TYPE];

export const SALE_STATUS = {
  DRAFT: 'DRAFT',
  QUOTE: 'QUOTE',
  AWAITING_PAYMENT: 'AWAITING_PAYMENT',
  CONFIRMED: 'CONFIRMED',
  IN_PRODUCTION: 'IN_PRODUCTION',
  READY: 'READY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
  LOST: 'LOST',
} as const;

export type SaleStatus = (typeof SALE_STATUS)[keyof typeof SALE_STATUS];

export const SALE_ITEM_CATEGORY = {
  FRAME: 'FRAME',
  LENS: 'LENS',
  TREATMENT: 'TREATMENT',
  ACCESSORY: 'ACCESSORY',
  SERVICE: 'SERVICE',
} as const;

export type SaleItemCategory =
  (typeof SALE_ITEM_CATEGORY)[keyof typeof SALE_ITEM_CATEGORY];

export const SALE_PAYMENT_METHOD = {
  PIX: 'PIX',
  CASH: 'CASH',
  DEBIT_CARD: 'DEBIT_CARD',
  CREDIT_CARD: 'CREDIT_CARD',
  STORE_CREDIT: 'STORE_CREDIT',
} as const;

export type SalePaymentMethod =
  (typeof SALE_PAYMENT_METHOD)[keyof typeof SALE_PAYMENT_METHOD];

export interface SaleInventoryItem {
  id: string;
  code: string;
  name: string;
  category: string;
  brand: string;
  stock: number;
  minStock: number;
  price: number;
}

export interface SaleItem {
  id?: string;
  inventoryItemId?: string | null;
  category: SaleItemCategory;
  description: string;
  quantity: number;
  unitPriceCents: number;
  discountCents: number;
  discountBasisPoints?: number;
  warrantyMonths: number;
  stockDeductedQty?: number;
  inventoryItem?: SaleInventoryItem | null;
}

export interface SalePayment {
  id?: string;
  method: SalePaymentMethod;
  amountCents: number;
  paidAt?: string;
  notes?: string | null;
}

export interface SaleInstallment {
  id?: string;
  number: number;
  amountCents: number;
  dueDate: string;
  paidAt?: string | null;
  status?: string;
}

export interface SaleOpticalLink {
  prescriptionId?: string | null;
  measurementId?: string | null;
}

export interface Sale {
  id: string;
  saleNumber: string;
  osNumber?: string | null;
  customerId: string;
  date: string;
  product: string;
  value: number;
  type: SaleType;
  status: SaleStatus;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  paidCents: number;
  balanceCents: number;
  sellerName?: string | null;
  expectedDelivery?: string | null;
  quoteValidUntil?: string | null;
  notes?: string | null;
  lossReason?: string | null;
  cancelReason?: string | null;
  customer: Customer;
  items: SaleItem[];
  payments: SalePayment[];
  installments: SaleInstallment[];
  opticalLink?: SaleOpticalLink | null;
}

export interface SalePayload {
  type: SaleType;
  customerId: string;
  sellerName?: string;
  expectedDelivery?: string;
  quoteValidUntil?: string;
  notes?: string;
  discountBasisPoints: number;
  prescriptionId?: string;
  measurementId?: string;
  items: Array<Omit<SaleItem, 'id' | 'inventoryItem' | 'stockDeductedQty' | 'discountCents'>>;
  payments: Array<Omit<SalePayment, 'id' | 'paidAt'>>;
  installments: Array<Omit<SaleInstallment, 'id' | 'paidAt' | 'status'>>;
}

