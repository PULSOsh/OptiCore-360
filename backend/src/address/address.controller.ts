import type { Request, Response } from 'express';

import { isRecord } from '../customer/customer.validation';

interface ViaCepAddress {
  street?: string | undefined;
  neighborhood?: string | undefined;
  city?: string | undefined;
  state?: string | undefined;
}

function parseViaCep(value: unknown): ViaCepAddress | null {
  if (!isRecord(value) || value.erro === true) return null;
  return {
    street: typeof value.logradouro === 'string' ? value.logradouro : undefined,
    neighborhood: typeof value.bairro === 'string' ? value.bairro : undefined,
    city: typeof value.localidade === 'string' ? value.localidade : undefined,
    state: typeof value.uf === 'string' ? value.uf : undefined,
  };
}

export async function lookupCep(request: Request, response: Response) {
  const rawCep = request.params.cep;
  const cep = (Array.isArray(rawCep) ? rawCep[0] ?? '' : rawCep ?? '').replace(/\D/g, '');
  if (!/^\d{8}$/.test(cep)) {
    response.status(400).json({
      code: 'INVALID_CEP',
      message: 'Informe um CEP com 8 dígitos.',
      fieldErrors: { cep: 'CEP inválido.' },
    });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const providerResponse = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
      signal: controller.signal,
    });
    if (!providerResponse.ok) {
      response.json({ found: false, manualAllowed: true });
      return;
    }
    const address = parseViaCep(await providerResponse.json());
    response.json({
      found: Boolean(address),
      ...(address ? { address } : {}),
      manualAllowed: true,
    });
  } catch {
    response.json({ found: false, manualAllowed: true });
  } finally {
    clearTimeout(timeout);
  }
}

