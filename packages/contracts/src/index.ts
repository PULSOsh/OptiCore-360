export type Eye = 'OD' | 'OE';
export interface PrescriptionEye { eye: Eye; sphere?: number; cylinder?: number; axis?: number; addition?: number; prism?: number; base?: string; }
export interface TenantContext { tenantId: string; unitIds: string[]; userId: string; }
