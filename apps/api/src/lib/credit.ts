import { prisma, SaleStatus, PaymentMethod, type Prisma } from '@opticore/database';
import { toNumber } from './sale-totals';

type TxClient = Prisma.TransactionClient | typeof prisma;

export class CreditError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

/**
 * Soma o valor total ja concedido via CREDIARIO (nao o saldo em aberto):
 * pagamentos registram o valor como recebido imediatamente neste sistema,
 * entao o credito concedido nao "some" quando a venda fica com saldo zero.
 */
export async function getCrediarioExposure(
  client: TxClient,
  tenantId: string,
  customerId: string,
): Promise<number> {
  const payments = await client.salePayment.findMany({
    where: {
      method: PaymentMethod.CREDIARIO,
      sale: { tenantId, customerId, status: { not: SaleStatus.CANCELADA } },
    },
    select: { amount: true },
  });

  return payments.reduce((sum, p) => sum + toNumber(p.amount), 0);
}

export async function assertCreditAvailable(
  client: TxClient,
  tenantId: string,
  customerId: string,
  additionalAmount: number,
): Promise<void> {
  if (additionalAmount <= 0) return;

  const customer = await client.customer.findUnique({ where: { id: customerId } });
  if (!customer) {
    throw new CreditError('cliente_nao_encontrado');
  }
  if (customer.creditBlocked) {
    throw new CreditError('cliente_bloqueado');
  }
  if (customer.creditLimit != null) {
    const exposure = await getCrediarioExposure(client, tenantId, customerId);
    if (exposure + additionalAmount > Number(customer.creditLimit)) {
      throw new CreditError('limite_credito_excedido');
    }
  }
}
