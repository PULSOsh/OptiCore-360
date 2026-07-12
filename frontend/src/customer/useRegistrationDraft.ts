import { useCallback, useEffect, useState } from 'react';

import {
  EMPTY_REGISTRATION_DRAFT,
  type AddressDraft,
  type PersonalDataDraft,
  type RegistrationDraft,
} from './customerForm.types';

const DRAFT_KEY = 'opticore:customer-registration:v1';
const DRAFT_TTL = 30 * 60 * 1000;

interface SafePersonalDraft extends Omit<PersonalDataDraft, 'cpf'> {
  cpf?: never;
}

interface StoredDraft {
  version: 1;
  expiresAt: number;
  personal: SafePersonalDraft;
  address: AddressDraft;
}

function readStoredDraft(): RegistrationDraft {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null') as StoredDraft | null;
    if (!parsed || parsed.version !== 1 || parsed.expiresAt < Date.now()) {
      sessionStorage.removeItem(DRAFT_KEY);
      return structuredClone(EMPTY_REGISTRATION_DRAFT);
    }
    return {
      ...structuredClone(EMPTY_REGISTRATION_DRAFT),
      personal: { ...parsed.personal, cpf: '' },
      address: parsed.address,
    };
  } catch {
    return structuredClone(EMPTY_REGISTRATION_DRAFT);
  }
}

export function useRegistrationDraft() {
  const [draft, setDraft] = useState<RegistrationDraft>(readStoredDraft);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!dirty) return;
    const { cpf: _cpf, ...personal } = draft.personal;
    const safeDraft: StoredDraft = {
      version: 1,
      expiresAt: Date.now() + DRAFT_TTL,
      personal,
      address: draft.address,
    };
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(safeDraft));
  }, [dirty, draft.address, draft.personal]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const updateDraft = useCallback((updater: (current: RegistrationDraft) => RegistrationDraft) => {
    setDirty(true);
    setDraft(updater);
  }, []);

  const replaceDraft = useCallback((nextDraft: RegistrationDraft) => {
    setDraft(nextDraft);
    setDirty(false);
    sessionStorage.removeItem(DRAFT_KEY);
  }, []);

  const clearDraft = useCallback(() => {
    sessionStorage.removeItem(DRAFT_KEY);
    setDirty(false);
  }, []);

  return { draft, updateDraft, replaceDraft, clearDraft, dirty };
}

