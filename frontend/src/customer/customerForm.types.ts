export const REGISTRATION_STEP = {
  PERSONAL: 0,
  ADDRESS: 1,
  OPTICAL: 2,
  REVIEW: 3,
} as const;

export type RegistrationStep = (typeof REGISTRATION_STEP)[keyof typeof REGISTRATION_STEP];

export interface PersonalDataDraft {
  name: string;
  phone: string;
  cpf: string;
  email: string;
  birthDate: string;
  gender: string;
  tags: string;
  preferences: string;
}

export interface AddressDraft {
  cep: string;
  number: string;
  street: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
}

export interface PrescriptionDraft {
  enabled: boolean;
  doctor: string;
  validUntil: string;
  odSpherical: string;
  odCylindrical: string;
  odAxis: string;
  odAddition: string;
  oeSpherical: string;
  oeCylindrical: string;
  oeAxis: string;
  oeAddition: string;
}

export interface MeasurementDraft {
  enabled: boolean;
  reference: string;
  dp: string;
  dnpOd: string;
  dnpOe: string;
  heightOd: string;
  heightOe: string;
  bridge: string;
  vertexDistance: string;
  notes: string;
}

export interface OpticalProfileDraft {
  currentLens: string;
  preferredLens: string;
  primaryUse: string;
  sensitivity: string;
  adaptation: string;
  notes: string;
  prescription: PrescriptionDraft;
  measurement: MeasurementDraft;
}

export interface RegistrationDraft {
  personal: PersonalDataDraft;
  address: AddressDraft;
  optical: OpticalProfileDraft;
}

export const EMPTY_REGISTRATION_DRAFT: RegistrationDraft = {
  personal: {
    name: '', phone: '', cpf: '', email: '', birthDate: '', gender: '', tags: '', preferences: '',
  },
  address: {
    cep: '', number: '', street: '', complement: '', neighborhood: '', city: '', state: '',
  },
  optical: {
    currentLens: '', preferredLens: '', primaryUse: '', sensitivity: '', adaptation: '', notes: '',
    prescription: {
      enabled: false, doctor: '', validUntil: '', odSpherical: '', odCylindrical: '', odAxis: '', odAddition: '',
      oeSpherical: '', oeCylindrical: '', oeAxis: '', oeAddition: '',
    },
    measurement: {
      enabled: false, reference: 'FAR', dp: '', dnpOd: '', dnpOe: '', heightOd: '', heightOe: '',
      bridge: '', vertexDistance: '', notes: '',
    },
  },
};

