export interface InstallmentPlanRow {
  number: number;
  amount: number;
  dueDate: Date;
}

function addMonths(date: Date, months: number): Date {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}

/**
 * Divide um valor financiado em N parcelas mensais a partir do primeiro
 * vencimento. Centavos de arredondamento ficam na ultima parcela, para a
 * soma das parcelas sempre bater exatamente com o valor total financiado.
 */
export function buildInstallmentPlan(amount: number, count: number, firstDueDate: Date): InstallmentPlanRow[] {
  const safeCount = Math.max(1, Math.floor(count));
  const base = Math.floor((amount / safeCount) * 100) / 100;
  const rows: InstallmentPlanRow[] = [];
  let allocated = 0;

  for (let i = 0; i < safeCount; i++) {
    const isLast = i === safeCount - 1;
    const installmentAmount = isLast ? Math.round((amount - allocated) * 100) / 100 : base;
    allocated += installmentAmount;
    rows.push({ number: i + 1, amount: installmentAmount, dueDate: addMonths(firstDueDate, i) });
  }

  return rows;
}
