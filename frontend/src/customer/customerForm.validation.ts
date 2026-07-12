import { REGISTRATION_STEP, type RegistrationDraft, type RegistrationStep } from './customerForm.types';

function digits(value: string) {
  return value.replace(/\D/g, '');
}

export function formatPhone(value: string) {
  const normalized = digits(value).slice(0, 11);
  if (normalized.length <= 2) return normalized;
  if (normalized.length <= 7) return `(${normalized.slice(0, 2)}) ${normalized.slice(2)}`;
  return `(${normalized.slice(0, 2)}) ${normalized.slice(2, 7)}-${normalized.slice(7)}`;
}

export function formatCpf(value: string) {
  const normalized = digits(value).slice(0, 11);
  return normalized
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1-$2');
}

export function formatCep(value: string) {
  const normalized = digits(value).slice(0, 8);
  return normalized.replace(/^(\d{5})(\d)/, '$1-$2');
}

function isValidCpf(value: string) {
  const normalized = digits(value);
  if (!normalized) return true;
  if (!/^\d{11}$/.test(normalized) || /^(\d)\1{10}$/.test(normalized)) return false;
  const digit = (length: number) => {
    let sum = 0;
    for (let index = 0; index < length; index += 1) {
      sum += Number(normalized[index]) * (length + 1 - index);
    }
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };
  return digit(9) === Number(normalized[9]) && digit(10) === Number(normalized[10]);
}

export function validateStep(step: RegistrationStep, draft: RegistrationDraft) {
  const errors: Record<string, string> = {};
  if (step === REGISTRATION_STEP.PERSONAL) {
    if (draft.personal.name.trim().length < 2) errors.name = 'Informe o nome completo.';
    if (!/^\d{10,11}$/.test(digits(draft.personal.phone))) errors.phone = 'Informe um WhatsApp com DDD.';
    if (!isValidCpf(draft.personal.cpf)) errors.cpf = 'CPF inválido.';
    if (draft.personal.email && !/^\S+@\S+\.\S+$/.test(draft.personal.email)) errors.email = 'E-mail inválido.';
  }
  if (step === REGISTRATION_STEP.ADDRESS) {
    if (!/^\d{8}$/.test(digits(draft.address.cep))) errors.cep = 'Informe um CEP com 8 dígitos.';
    if (!draft.address.number.trim()) errors.number = 'Informe o número ou s/n.';
  }
  if (step === REGISTRATION_STEP.OPTICAL && draft.optical.prescription.enabled) {
    const required = [
      'odSpherical', 'odCylindrical', 'odAxis', 'odAddition',
      'oeSpherical', 'oeCylindrical', 'oeAxis', 'oeAddition',
    ] as const;
    required.forEach((field) => {
      if (draft.optical.prescription[field] === '') errors[`prescription.${field}`] = 'Obrigatório.';
    });
  }
  return errors;
}

