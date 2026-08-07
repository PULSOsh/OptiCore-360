import { prisma, SaleStatus, PaymentMethod, type Prisma } from '@opticore/database';
import { computeSaleTotals } from './sale-totals';

type TxClient = Prisma.TransactionClient | typeof prisma;

export class CreditError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

/**
 * Saldo em aberto de vendas originadas via CREDIARIO — diminui conforme o
 * cliente paga de verdade (SalePayment com outro metodo na mesma venda) e
 * some quando a divida e quitada. Nao e a soma historica de tudo que ja foi
 * concedido: isso ficaria preso no limite do cliente para sempre.
 */
export async function getCrediarioExposure(
  client: TxClient,
  tenantId: string,
  customerId: string,
): Promise<number> {
  const sales = await client.sale.findMany({
    where: {
      tenantId,
      customerId,
      status: { not: SaleStatus.CANCELADA },
      payments: { some: { method: PaymentMethod.CREDIARIO } },
    },
    include: { items: true, payments: true },
  });

  return sales.reduce((sum, s) => sum + computeSaleTotals(s).balance, 0);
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
