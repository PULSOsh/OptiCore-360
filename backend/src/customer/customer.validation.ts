import {
  MEASUREMENT_REFERENCE,
  type CreateCustomerInput,
  type CustomerAddressInput,
  type CustomerPersonalInput,
  type OpticalBatchInput,
  type OpticalMeasurementInput,
  type OpticalProfileInput,
  type PrescriptionInput,
} from './customer.types';

export interface ValidationResult<T> {
  value?: T;
  fieldErrors: Record<string, string>;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function optionalString(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function requiredString(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function optionalNumber(value: unknown) {
  if (value === '' || value === null || value === undefined) return undefined;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function normalizePhone(value: unknown) {
  const digits = typeof value === 'string' ? value.replace(/\D/g, '') : '';
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
}

export function isValidPhone(value: string) {
  return /^55\d{10,11}$/.test(value);
}

export function normalizeCpf(value: unknown) {
  return typeof value === 'string' ? value.replace(/\D/g, '') : '';
}

export function isValidCpf(value: string) {
  if (!/^\d{11}$/.test(value) || /^(\d)\1{10}$/.test(value)) return false;
  const calculateDigit = (length: number) => {
    let sum = 0;
    for (let index = 0; index < length; index += 1) {
      sum += Number(value[index]) * (length + 1 - index);
    }
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };
  return calculateDigit(9) === Number(value[9]) && calculateDigit(10) === Number(value[10]);
}

function parseTags(value: unknown) {
  if (Array.isArray(value)) {
    return value.filter((tag): tag is string => typeof tag === 'string').map((tag) => tag.trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value.split(',').map((tag) => tag.trim()).filter(Boolean);
  }
  return [];
}

export function parseCustomerInput(body: unknown): ValidationResult<CreateCustomerInput> {
  const fieldErrors: Record<string, string> = {};
  if (!isRecord(body)) return { fieldErrors: { form: 'Dados inválidos.' } };

  const hasBlocks = isRecord(body.personal);
  const personalRecord = hasBlocks ? body.personal as Record<string, unknown> : body;
  const addressRecord = hasBlocks && isRecord(body.address) ? body.address : undefined;
  const name = requiredString(personalRecord.name);
  const phone = requiredString(personalRecord.phone);
  const phoneNormalized = normalizePhone(phone);
  const cpf = normalizeCpf(personalRecord.cpf);
  const birthDate = optionalString(personalRecord.birthDate);

  if (name.length < 2) fieldErrors.name = 'Informe o nome completo.';
  if (!isValidPhone(phoneNormalized)) fieldErrors.phone = 'Informe um WhatsApp válido com DDD.';
  if (cpf && !isValidCpf(cpf)) fieldErrors.cpf = 'CPF inválido.';
  if (birthDate && (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || birthDate > new Date().toISOString().slice(0, 10))) {
    fieldErrors.birthDate = 'Data de nascimento inválida.';
  }

  let address: CustomerAddressInput | undefined;
  if (addressRecord) {
    const cep = requiredString(addressRecord.cep).replace(/\D/g, '');
    const number = requiredString(addressRecord.number);
    if (!/^\d{8}$/.test(cep)) fieldErrors.cep = 'Informe um CEP com 8 dígitos.';
    if (!number) fieldErrors.number = 'Informe o número ou s/n.';
    address = {
      cep,
      number,
      street: optionalString(addressRecord.street),
      complement: optionalString(addressRecord.complement),
      neighborhood: optionalString(addressRecord.neighborhood),
      city: optionalString(addressRecord.city),
      state: optionalString(addressRecord.state)?.toUpperCase(),
    };
  } else if (hasBlocks) {
    fieldErrors.cep = 'Informe o endereço do cliente.';
  }

  if (Object.keys(fieldErrors).length) return { fieldErrors };

  const age = optionalNumber(personalRecord.age);
  const personal: CustomerPersonalInput = {
    name,
    phone,
    phoneNormalized,
    email: optionalString(personalRecord.email),
    cpf: cpf || undefined,
    birthDate,
    gender: optionalString(personalRecord.gender),
    age: age === undefined ? undefined : Math.trunc(age),
    tags: parseTags(personalRecord.tags),
    preferences: optionalString(personalRecord.preferences),
  };

  return { value: { personal, address, legacy: !hasBlocks }, fieldErrors };
}

function validateRange(
  fieldErrors: Record<string, string>,
  field: string,
  value: number | undefined,
  minimum: number,
  maximum: number,
) {
  if (value !== undefined && (value < minimum || value > maximum)) {
    fieldErrors[field] = `Valor deve estar entre ${minimum} e ${maximum}.`;
  }
}

function parsePrescription(value: unknown, fieldErrors: Record<string, string>) {
  if (!isRecord(value)) return undefined;
  const fields = [
    'odSpherical', 'odCylindrical', 'odAxis', 'odAddition',
    'oeSpherical', 'oeCylindrical', 'oeAxis', 'oeAddition',
  ] as const;
  const numbers = Object.fromEntries(fields.map((field) => [field, optionalNumber(value[field])])) as Record<(typeof fields)[number], number | undefined>;
  fields.forEach((field) => {
    if (numbers[field] === undefined) fieldErrors[`prescription.${field}`] = 'Campo obrigatório.';
  });
  validateRange(fieldErrors, 'prescription.odSpherical', numbers.odSpherical, -30, 30);
  validateRange(fieldErrors, 'prescription.oeSpherical', numbers.oeSpherical, -30, 30);
  validateRange(fieldErrors, 'prescription.odCylindrical', numbers.odCylindrical, -10, 10);
  validateRange(fieldErrors, 'prescription.oeCylindrical', numbers.oeCylindrical, -10, 10);
  validateRange(fieldErrors, 'prescription.odAxis', numbers.odAxis, 0, 180);
  validateRange(fieldErrors, 'prescription.oeAxis', numbers.oeAxis, 0, 180);
  validateRange(fieldErrors, 'prescription.odAddition', numbers.odAddition, 0, 4);
  validateRange(fieldErrors, 'prescription.oeAddition', numbers.oeAddition, 0, 4);
  if (Object.keys(fieldErrors).some((field) => field.startsWith('prescription.'))) return undefined;
  return {
    doctor: requiredString(value.doctor) || 'Não informado',
    validUntil: optionalString(value.validUntil) ? new Date(String(value.validUntil)) : undefined,
    odSpherical: numbers.odSpherical as number,
    odCylindrical: numbers.odCylindrical as number,
    odAxis: Math.trunc(numbers.odAxis as number),
    odAddition: numbers.odAddition as number,
    oeSpherical: numbers.oeSpherical as number,
    oeCylindrical: numbers.oeCylindrical as number,
    oeAxis: Math.trunc(numbers.oeAxis as number),
    oeAddition: numbers.oeAddition as number,
  } satisfies PrescriptionInput;
}

function parseMeasurement(value: unknown, fieldErrors: Record<string, string>) {
  if (!isRecord(value)) return undefined;
  const reference = value.reference === MEASUREMENT_REFERENCE.FAR || value.reference === MEASUREMENT_REFERENCE.NEAR
    ? value.reference
    : undefined;
  const measurement: OpticalMeasurementInput = {
    reference,
    dnpOd: optionalNumber(value.dnpOd),
    dnpOe: optionalNumber(value.dnpOe),
    dp: optionalNumber(value.dp),
    heightOd: optionalNumber(value.heightOd),
    heightOe: optionalNumber(value.heightOe),
    bridge: optionalNumber(value.bridge),
    vertexDistance: optionalNumber(value.vertexDistance),
    notes: optionalString(value.notes),
  };
  validateRange(fieldErrors, 'measurement.dp', measurement.dp, 40, 80);
  validateRange(fieldErrors, 'measurement.dnpOd', measurement.dnpOd, 20, 45);
  validateRange(fieldErrors, 'measurement.dnpOe', measurement.dnpOe, 20, 45);
  validateRange(fieldErrors, 'measurement.heightOd', measurement.heightOd, 5, 50);
  validateRange(fieldErrors, 'measurement.heightOe', measurement.heightOe, 5, 50);
  validateRange(fieldErrors, 'measurement.bridge', measurement.bridge, 5, 40);
  validateRange(fieldErrors, 'measurement.vertexDistance', measurement.vertexDistance, 5, 30);
  if ((measurement.dp || measurement.dnpOd || measurement.dnpOe) && !reference) {
    fieldErrors['measurement.reference'] = 'Informe se a medida é de longe ou perto.';
  }
  if (measurement.dp && measurement.dnpOd && measurement.dnpOe
    && Math.abs(measurement.dp - measurement.dnpOd - measurement.dnpOe) > 2) {
    fieldErrors['measurement.dp'] = 'DP e soma das DNP divergem mais de 2 mm.';
  }
  return measurement;
}

export function parseOpticalBatch(body: unknown): ValidationResult<OpticalBatchInput> {
  const fieldErrors: Record<string, string> = {};
  if (!isRecord(body)) return { fieldErrors: { form: 'Dados inválidos.' } };
  const idempotencyKey = requiredString(body.idempotencyKey);
  if (idempotencyKey.length < 8) fieldErrors.idempotencyKey = 'Chave idempotente inválida.';
  const profileRecord = isRecord(body.profile) ? body.profile : {};
  const profile: OpticalProfileInput = {
    currentLens: optionalString(profileRecord.currentLens),
    preferredLens: optionalString(profileRecord.preferredLens),
    primaryUse: optionalString(profileRecord.primaryUse),
    sensitivity: optionalString(profileRecord.sensitivity),
    adaptation: optionalString(profileRecord.adaptation),
    notes: optionalString(profileRecord.notes),
  };
  const prescription = parsePrescription(body.prescription, fieldErrors);
  const measurement = parseMeasurement(body.measurement, fieldErrors);
  if (Object.keys(fieldErrors).length) return { fieldErrors };
  return { value: { idempotencyKey, profile, prescription, measurement }, fieldErrors };
}

