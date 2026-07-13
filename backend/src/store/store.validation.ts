export function validateStoreIdentity(body: Record<string, unknown>): {
  name?: string;
  tradeName?: string;
  cnpj?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
} {
  const result: Record<string, string> = {};
  const stringFields = [
    'name', 'tradeName', 'cnpj', 'phone', 'email',
    'address', 'city', 'state', 'zipCode',
  ] as const;

  for (const field of stringFields) {
    const value = body[field];
    if (value !== undefined && value !== null) {
      if (typeof value !== 'string') {
        throw new Error(`O campo "${field}" deve ser texto.`);
      }
      const trimmed = value.trim();
      if (trimmed.length > 0) {
        result[field] = trimmed;
      }
    }
  }

  if (result['cnpj'] !== undefined) {
    const digits = result['cnpj'].replace(/\D/g, '');
    if (digits.length !== 14) {
      throw new Error('CNPJ deve ter 14 dígitos.');
    }
    result['cnpj'] = digits;
  }

  if (result['email'] !== undefined) {
    if (!result['email'].includes('@')) {
      throw new Error('E-mail inválido.');
    }
  }

  if (result['zipCode'] !== undefined) {
    const digits = result['zipCode'].replace(/\D/g, '');
    if (digits.length !== 8) {
      throw new Error('CEP deve ter 8 dígitos.');
    }
    result['zipCode'] = digits;
  }

  return result;
}
