export const MEASUREMENT_REFERENCE = {
  FAR: 'FAR',
  NEAR: 'NEAR',
} as const;

export type MeasurementReference =
  (typeof MEASUREMENT_REFERENCE)[keyof typeof MEASUREMENT_REFERENCE];

export const OCCURRENCE_TYPE = {
  NOTE: 'NOTE',
  ADAPTATION: 'ADAPTATION',
  RETURN_RESULT: 'RETURN_RESULT',
} as const;

export type OccurrenceType = (typeof OCCURRENCE_TYPE)[keyof typeof OCCURRENCE_TYPE];

export const OPTICAL_REQUEST_STATUS = {
  PROCESSING: 'PROCESSING',
  SUCCEEDED: 'SUCCEEDED',
  FAILED: 'FAILED',
} as const;

export interface CustomerAddressInput {
  cep: string;
  number: string;
  street?: string | undefined;
  complement?: string | undefined;
  neighborhood?: string | undefined;
  city?: string | undefined;
  state?: string | undefined;
}

export interface CustomerPersonalInput {
  name: string;
  phone: string;
  phoneNormalized: string;
  email?: string | undefined;
  cpf?: string | undefined;
  birthDate?: string | undefined;
  gender?: string | undefined;
  age?: number | undefined;
  tags: string[];
  preferences?: string | undefined;
}

export interface CreateCustomerInput {
  personal: CustomerPersonalInput;
  address?: CustomerAddressInput | undefined;
  legacy: boolean;
}

export interface PrescriptionInput {
  doctor: string;
  validUntil?: Date | undefined;
  odSpherical: number;
  odCylindrical: number;
  odAxis: number;
  odAddition: number;
  oeSpherical: number;
  oeCylindrical: number;
  oeAxis: number;
  oeAddition: number;
}

export interface OpticalProfileInput {
  currentLens?: string | undefined;
  preferredLens?: string | undefined;
  primaryUse?: string | undefined;
  sensitivity?: string | undefined;
  adaptation?: string | undefined;
  notes?: string | undefined;
}

export interface OpticalMeasurementInput {
  reference?: MeasurementReference | undefined;
  dnpOd?: number | undefined;
  dnpOe?: number | undefined;
  dp?: number | undefined;
  heightOd?: number | undefined;
  heightOe?: number | undefined;
  bridge?: number | undefined;
  vertexDistance?: number | undefined;
  notes?: string | undefined;
}

export interface OpticalBatchInput {
  idempotencyKey: string;
  profile: OpticalProfileInput;
  prescription?: PrescriptionInput | undefined;
  measurement?: OpticalMeasurementInput | undefined;
}

