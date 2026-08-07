'use client';

import { useEffect, useState } from 'react';
import type { CreatePaymentInput } from './api';

export const PAYMENT_METHODS: { value: string; label: string }[] = [
  { value: 'DINHEIRO', label: 'Dinheiro' },
  { value: 'CARTAO_CREDITO', label: 'Cartão de crédito' },
  { value: 'CARTAO_DEBITO', label: 'Cartão de débito' },
  { value: 'PIX', label: 'Pix' },
  { value: 'CREDIARIO', label: 'Crediário' },
  { value: 'BOLETO', label: 'Boleto' },
];

export const REAL_PAYMENT_METHODS = PAYMENT_METHODS.filter((m) => m.value !== 'CREDIARIO');

function currency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function addMonths(dateStr: string, months: number): Date {
  const d = new Date(dateStr);
  d.setMonth(d.getMonth() + months);
  return d;
}

export function PaymentPlanFields({
  total,
  onChange,
}: {
  total: number;
  onChange: (payments: CreatePaymentInput[]) => void;
}) {
  const [method, setMethod] = useState('DINHEIRO');
  const [amount, setAmount] = useState('');
  const [entrada, setEntrada] = useState('');
  const [entradaMethod, setEntradaMethod] = useState('DINHEIRO');
  const [installmentsCount, setInstallmentsCount] = useState('1');
  const [firstDueDate, setFirstDueDate] = useState('');

  const isCrediario = method === 'CREDIARIO';
  const entradaValue = Number(entrada) || 0;
  const financedAmount = Math.max(0, total - entradaValue);
  const parcelas = Math.max(1, Number(installmentsCount) || 1);
  const parcelaValue = financedAmount / parcelas;

  useEffect(() => {
    if (!isCrediario) {
      const value = Number(amount) || 0;
      onChange(value > 0 ? [{ method, amount: value }] : []);
      return;
    }

    const payments: CreatePaymentInput[] = [];
    if (entradaValue > 0) {
      payments.push({ method: entradaMethod, amount: entradaValue });
    }
    if (financedAmount > 0 && firstDueDate) {
      payments.push({
        method: 'CREDIARIO',
        amount: financedAmount,
        installments: parcelas,
        firstInstallmentDueDate: new Date(firstDueDate).toISOString(),
      });
    }
    onChange(payments);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [method, amount, entrada, entradaMethod, installmentsCount, firstDueDate, total]);

  return (
    <>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="paymentMethod">Forma de pagamento</label>
          <select id="paymentMethod" value={method} onChange={(e) => setMethod(e.target.value)}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        {!isCrediario && (
          <div className="field">
            <label htmlFor="paymentAmount">Valor pago agora</label>
            <input
              id="paymentAmount"
              type="number"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
        )}

        {isCrediario && (
          <>
            <div className="field">
              <label htmlFor="entrada">Entrada (opcional)</label>
              <input id="entrada" type="number" step="0.01" value={entrada} onChange={(e) => setEntrada(e.target.value)} />
            </div>
            {entradaValue > 0 && (
              <div className="field">
                <label htmlFor="entradaMethod">Forma da entrada</label>
                <select id="entradaMethod" value={entradaMethod} onChange={(e) => setEntradaMethod(e.target.value)}>
                  {REAL_PAYMENT_METHODS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="field">
              <label htmlFor="installmentsCount">Parcelas</label>
              <input
                id="installmentsCount"
                type="number"
                min={1}
                step={1}
                value={installmentsCount}
                onChange={(e) => setInstallmentsCount(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="firstDueDate">Vencimento da 1ª parcela</label>
              <input
                id="firstDueDate"
                type="date"
                value={firstDueDate}
                onChange={(e) => setFirstDueDate(e.target.value)}
              />
            </div>
          </>
        )}
      </div>

      {isCrediario && financedAmount > 0 && (
        <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
          {entradaValue > 0 && <>Entrada de {currency(entradaValue)} + </>}
          {parcelas}x de {currency(parcelaValue)} no crediário
          {firstDueDate
            ? ` — vencendo em ${Array.from({ length: parcelas }, (_, i) =>
                addMonths(firstDueDate, i).toLocaleDateString('pt-BR'),
              ).join(', ')}`
            : ' — informe o vencimento da 1ª parcela'}
        </p>
      )}
    </>
  );
}
