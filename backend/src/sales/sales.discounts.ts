import { SalesDomainError, type SaleInput } from './sales.types';

export const ROLE_DISCOUNT_CEILING = {
  ADMIN: 10_000,
  CONSULTANT: 1_000,
  MARKETING: 0,
} as const;

export type DiscountRole = keyof typeof ROLE_DISCOUNT_CEILING;

function isDiscountRole(role: string): role is DiscountRole {
  return role in ROLE_DISCOUNT_CEILING;
}

export interface DiscountLimitSources {
  profileLimitBasisPoints: number | null;
  role: string;
  userLimitBasisPoints: number | null;
}

export function effectiveDiscountLimit({
  profileLimitBasisPoints,
  role,
  userLimitBasisPoints,
}: DiscountLimitSources): number {
  const roleLimit = isDiscountRole(role) ? ROLE_DISCOUNT_CEILING[role] : 0;
  return Math.min(
    roleLimit,
    ...(profileLimitBasisPoints === null ? [] : [profileLimitBasisPoints]),
    ...(userLimitBasisPoints === null ? [] : [userLimitBasisPoints]),
  );
}

export function assertDiscountsWithinLimit(input: SaleInput, limitBasisPoints: number): void {
  const requested = [input.discountBasisPoints, ...input.items.map((item) => item.discountBasisPoints)];
  if (requested.some((value) => value > limitBasisPoints)) {
    throw new SalesDomainError(
      'DISCOUNT_LIMIT_EXCEEDED',
      'O desconto informado excede o limite permitido para este perfil.',
      403,
    );
  }
}
