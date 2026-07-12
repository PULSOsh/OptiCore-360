const SYSTEM_VALUE_LABELS: Record<string, string> = {
  DRAFT: 'Rascunho',
  QUOTE: 'Orçamento',
  AWAITING_PAYMENT: 'Aguardando pagamento',
  CONFIRMED: 'Confirmada',
  IN_PRODUCTION: 'Em produção',
  READY: 'Pronta',
  DELIVERED: 'Entregue',
  CANCELLED: 'Cancelada',
  LOST: 'Perdida',
  PENDING: 'Pendente',
  PAID: 'Pago',
  OVERDUE: 'Em atraso',
  FRAME: 'Armação',
  LENS: 'Lentes',
  TREATMENT: 'Tratamento',
  ACCESSORY: 'Acessório',
  SERVICE: 'Serviço',
  CASH: 'Dinheiro',
  DEBIT_CARD: 'Cartão de débito',
  CREDIT_CARD: 'Cartão de crédito',
  STORE_CREDIT: 'Crediário da loja',
  PIX: 'PIX',
  exam: 'Exame',
  delivery: 'Entrega',
  fitting: 'Ajuste',
  followup: 'Acompanhamento',
};

export function translateSystemValue(value?: string | null) {
  if (!value) return '';
  return SYSTEM_VALUE_LABELS[value] || value.replaceAll('_', ' ').toLowerCase();
}
