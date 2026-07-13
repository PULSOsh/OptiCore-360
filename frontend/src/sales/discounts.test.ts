import { describe, expect, it } from 'vitest';

import { discountCentsFor, emptySaleDraft, saleTotals } from './salesForm.types';

describe('discounts', () => {
  it('rounds 12.5% discounts in cents', () => {
    expect(discountCentsFor(101, 1_250)).toBe(13);
  });

  it('applies item discount before the general discount', () => {
    const draft = emptySaleDraft('QUOTE');
    draft.items = [{ category: 'FRAME', description: 'Armação', quantity: 1, unitPriceCents: 101, discountCents: 0, discountBasisPoints: 1_250, warrantyMonths: 6 }];
    draft.discountBasisPoints = 1_250;
    expect(saleTotals(draft)).toMatchObject({ subtotalCents: 88, discountCents: 11, totalCents: 77 });
  });
});
