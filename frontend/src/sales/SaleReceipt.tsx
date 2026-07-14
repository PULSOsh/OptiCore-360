
import { BadgeCheck, CircleDollarSign, Loader2, Package, Printer, Receipt, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';

import { getSale } from '../services/salesApi';
import type { Sale } from '../types';

function currency(value: number): string {
  return (value / 100).toLocaleString('pt-BR', { currency: 'BRL', style: 'currency' });
}

export function SaleReceipt() {
  const { saleId } = useParams<{ saleId: string }>();
  const [sale, setSale] = useState<Sale | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (!saleId) return;
      try {
        setLoading(true);
        const data = await getSale(saleId);
        setSale(data);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Erro ao carregar venda.');
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [saleId]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="animate-spin text-brandPrimary" size={40} />
      </div>
    );
  }

  if (error || !sale) {
    return (
      <div className="flex h-screen items-center justify-center">
        <p className="text-danger">{error || 'Venda não encontrada'}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 print:bg-white print:py-0">
      <div className="mx-auto w-full max-w-[800px]">
        {/* Ações ocultas na impressão */}
        <div className="mb-6 flex justify-end print:hidden">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 rounded-xl bg-brandPrimary px-5 py-2.5 font-semibold text-white transition-colors hover:bg-brandPrimary-hover"
          >
            <Printer size={20} />
            Imprimir Comprovante
          </button>
        </div>

        {/* Corpo do Recibo */}
        <div className="relative overflow-hidden bg-white px-10 py-12 shadow-xl print:shadow-none sm:rounded-2xl">
          {/* Decorative background lines */}
          <div className="absolute -left-24 bottom-0 h-96 w-96 opacity-[0.03]">
            <svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
              <path fill="#0F766E" d="M44.7,-76.4C58.8,-69.2,71.8,-59.1,80.1,-46.2C88.4,-33.3,92.1,-16.6,90.4,-0.9C88.8,14.8,81.9,29.6,72.4,41.9C63,54.1,51,63.9,37.3,71.6C23.6,79.2,8.1,84.7,-6.8,84.1C-21.7,83.5,-35.9,76.8,-48.7,68C-61.5,59.3,-72.9,48.5,-80.5,35.2C-88.1,21.9,-91.9,6.2,-89.6,-8.7C-87.3,-23.5,-79,-37.6,-68.3,-48.9C-57.6,-60.2,-44.6,-68.8,-31.1,-75.4C-17.6,-82.1,-3.6,-86.7,10.6,-86C24.8,-85.3,44.7,-76.4,44.7,-76.4Z" transform="translate(100 100)" />
            </svg>
          </div>

          <div className="relative z-10">
            {/* Header */}
            <header className="flex items-start justify-between border-b-[3px] border-brandPrimary pb-8">
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-3">
                  {/* Óculos Icon - Simplified */}
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brandPrimary">
                    <circle cx="6" cy="15" r="4" />
                    <circle cx="18" cy="15" r="4" />
                    <path d="M14 15a2 2 0 0 0-4 0" />
                    <path d="M2.5 13 5 7c.7-1.3 1.4-2 3-2" />
                    <path d="M21.5 13 19 7c-.7-1.3-1.5-2-3-2" />
                  </svg>
                </div>
                <h1 className="mt-2 text-2xl font-bold tracking-tight text-textPrimary">Ótica SOS Ribeiro</h1>
                <p className="mt-1 text-sm font-medium text-brandPrimary">Cuidando da sua visão, todos os dias.</p>
              </div>

              <div className="text-right">
                <h2 className="text-xl font-bold text-textPrimary">COMPROVANTE DE VENDA</h2>
                <div className="mt-4">
                  <p className="text-sm text-textSecondary">Código da venda</p>
                  <p className="text-xl font-bold text-textPrimary">{sale.saleNumber || `VEN-${sale.id.slice(0, 8)}`}</p>
                </div>
                <div className="mt-2 flex items-center justify-end gap-2 text-sm text-textSecondary">
                  <Receipt size={16} />
                  Emitido em: {new Date(sale.date).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' })}
                </div>
              </div>
            </header>

            {/* Status Badge */}
            <div className="mt-6 flex justify-end">
              <div className="inline-flex items-center gap-2 rounded-lg border border-success/30 bg-success/10 px-4 py-2 font-bold text-success">
                <BadgeCheck size={20} />
                VENDA CONFIRMADA
              </div>
            </div>

            {/* Info Grid */}
            <div className="mt-6 grid grid-cols-2 gap-6">
              {/* Cliente */}
              <div className="rounded-2xl border border-border bg-slate-50/50 p-6">
                <div className="flex items-center gap-3 border-b border-border pb-4">
                  <div className="rounded-full bg-brandPrimary p-2 text-white">
                    <User size={20} />
                  </div>
                  <h3 className="font-bold text-brandPrimary">DADOS DO CLIENTE</h3>
                </div>
                <div className="mt-4 space-y-3">
                  <div className="grid grid-cols-[100px_1fr] items-center">
                    <span className="flex items-center gap-2 text-textSecondary"><User size={16} /> Cliente:</span>
                    <span className="font-bold text-textPrimary">{sale.customer.name}</span>
                  </div>
                  <div className="grid grid-cols-[100px_1fr] items-center">
                    <span className="flex items-center gap-2 text-textSecondary"><Receipt size={16} /> Telefone:</span>
                    <span className="font-bold text-textPrimary">{sale.customer.phone || 'Não informado'}</span>
                  </div>
                </div>
              </div>

              {/* Venda */}
              <div className="rounded-2xl border border-border bg-slate-50/50 p-6">
                <div className="flex items-center gap-3 border-b border-border pb-4">
                  <div className="rounded-full bg-brandPrimary p-2 text-white">
                    <Package size={20} />
                  </div>
                  <h3 className="font-bold text-brandPrimary">DADOS DA VENDA</h3>
                </div>
                <div className="mt-4 space-y-3">
                  <div className="grid grid-cols-[100px_1fr] items-center">
                    <span className="flex items-center gap-2 text-textSecondary"><User size={16} /> Vendedor:</span>
                    <span className="font-bold text-textPrimary">{sale.sellerName || 'Gustavo'}</span>
                  </div>
                  <div className="grid grid-cols-[100px_1fr] items-center">
                    <span className="flex items-center gap-2 text-textSecondary"><BadgeCheck size={16} /> Status:</span>
                    <span className="font-bold text-success">Confirmada</span>
                  </div>
                  <div className="grid grid-cols-[100px_1fr] items-center">
                    <span className="flex items-center gap-2 text-textSecondary"><Receipt size={16} /> CPF/CNPJ:</span>
                    <span className="font-bold text-textPrimary">{sale.customer.cpf || 'Não informado'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Produtos */}
            <div className="mt-6 rounded-2xl border border-border bg-white">
              <div className="flex items-center gap-3 border-b border-border p-6 pb-4">
                <div className="rounded-full bg-brandPrimary p-2 text-white">
                  <Package size={20} />
                </div>
                <h3 className="font-bold text-brandPrimary">PRODUTOS</h3>
              </div>
              <div className="p-6 pt-0">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="bg-brandPrimary text-white">
                      <th className="rounded-l-lg py-3 pl-4 font-semibold">Qtd</th>
                      <th className="py-3 font-semibold">Descrição</th>
                      <th className="py-3 font-semibold">Valor bruto</th>
                      <th className="py-3 font-semibold">Desconto</th>
                      <th className="rounded-r-lg py-3 pr-4 text-right font-semibold">Total líquido</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {sale.items.map((item, idx) => {
                      const totalCents = item.unitPriceCents * item.quantity;
                      const discountCents = item.discountCents || 0;
                      const liquidCents = totalCents - discountCents;
                      return (
                        <tr key={item.id || idx}>
                          <td className="py-4 pl-4 text-textPrimary">{item.quantity}</td>
                          <td className="py-4 font-semibold text-textPrimary">{item.description}</td>
                          <td className="py-4 text-textSecondary">{currency(totalCents)}</td>
                          <td className="py-4 text-textSecondary">{currency(discountCents)}</td>
                          <td className="py-4 pr-4 text-right font-semibold text-textPrimary">{currency(liquidCents)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Resumo Financeiro */}
            <div className="mt-6 flex justify-end">
              <div className="w-full max-w-[360px] rounded-2xl border border-border bg-slate-50/50 p-6">
                <div className="flex items-center gap-3 pb-4">
                  <div className="rounded-full bg-brandPrimary p-2 text-white">
                    <CircleDollarSign size={20} />
                  </div>
                  <h3 className="font-bold text-brandPrimary">RESUMO FINANCEIRO</h3>
                </div>
                
                <div className="mt-2 space-y-3">
                  <div className="flex justify-between font-medium text-textSecondary">
                    <span>Subtotal:</span>
                    <span>{currency(sale.subtotalCents)}</span>
                  </div>
                  <div className="flex justify-between font-medium text-textSecondary">
                    <span>Desconto:</span>
                    <span className="text-success">- {currency(sale.discountCents)}</span>
                  </div>
                </div>

                <div className="my-4 border-t border-dashed border-border" />

                <div className="rounded-xl bg-success/10 p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-brandPrimary">TOTAL FINAL:</span>
                    <span className="text-2xl font-bold text-textPrimary">{currency(sale.totalCents)}</span>
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  <div className="flex justify-between font-medium text-textSecondary">
                    <span>Total Pago:</span>
                    <span>{currency(sale.paidCents)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-textSecondary">
                    <span>Saldo Devedor:</span>
                    <span className="text-success">{currency(sale.balanceCents)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <footer className="mt-12 space-y-8 pb-8 text-center text-sm text-textSecondary">
              <div className="flex items-center justify-center gap-2">
                <BadgeCheck size={16} className="text-brandPrimary" />
                Documento gerado automaticamente pelo sistema.
              </div>

              <div className="flex items-center justify-center gap-4">
                <div className="h-px w-12 bg-border" />
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-textMuted">
                  <circle cx="6" cy="15" r="4" />
                  <circle cx="18" cy="15" r="4" />
                  <path d="M14 15a2 2 0 0 0-4 0" />
                  <path d="M2.5 13 5 7c.7-1.3 1.4-2 3-2" />
                  <path d="M21.5 13 19 7c-.7-1.3-1.5-2-3-2" />
                </svg>
                <div className="h-px w-12 bg-border" />
              </div>

              <div>
                <p className="font-bold text-brandPrimary">Obrigado por confiar na Ótica SOS Ribeiro!</p>
                <p>Estamos sempre à disposição para cuidar da sua visão.</p>
              </div>

              <div className="mt-16 flex justify-end">
                <div className="w-64 border-t border-dashed border-border pt-2 text-center">
                  Assinatura do cliente
                </div>
              </div>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
