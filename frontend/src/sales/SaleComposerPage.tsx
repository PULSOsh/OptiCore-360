import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, CircleDollarSign, Sparkles } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { FloatingNotice } from '../components/FloatingNotice';
import { PageHeader, SurfaceCard } from '../components/PageChrome';
import {
  confirmQuote,
  createSale,
  getSale,
  getSalesCatalog,
  getSalesCustomer,
  listCustomers,
  listSalesConsultants,
  SalesApiError,
  updateQuote,
} from '../services/salesApi';
import {
  SALE_ITEM_CATEGORY,
  SALE_TYPE,
  type Customer,
  type SaleInventoryItem,
  type SaleItem,
  type SaleItemCategory,
  type SalePaymentMethod,
} from '../types';
import type { ScheduleConsultant } from '../calendar/schedule.constants';
import {
  DEFAULT_PAYMENT_METHOD,
  basisPointsForDiscount,
  emptySaleDraft,
  newManualItem,
  SALE_STEP,
  saleTotals,
  toSalePayload,
  type SaleDraft,
} from './salesForm.types';
import { SaleStepPanels } from './SaleStepPanels';
import { SalesStepper } from './SalesStepper';

export function money(cents: number) {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function decimalToCents(value: string) {
  const numeric = Number(value.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(numeric) ? Math.max(0, Math.round(numeric * 100)) : 0;
}

export function centsToInput(cents: number) {
  return (cents / 100).toFixed(2).replace('.', ',');
}

function dateInput(value?: string | null) {
  return value ? value.slice(0, 10) : '';
}

function addMonths(months: number) {
  const date = new Date();
  date.setMonth(date.getMonth() + months);
  return date.toISOString().slice(0, 10);
}

export function SaleComposerPage() {
  const navigate = useNavigate();
  const { saleId } = useParams();
  const [searchParams] = useSearchParams();
  const initialType =
    searchParams.get('mode') === 'quote' || saleId ? SALE_TYPE.QUOTE : SALE_TYPE.SALE;
  const [draft, setDraft] = useState<SaleDraft>(() => emptySaleDraft(initialType));
  const [currentStep, setCurrentStep] = useState(0);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [catalog, setCatalog] = useState<SaleInventoryItem[]>([]);
  const [consultants, setConsultants] = useState<ScheduleConsultant[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [manualCategory, setManualCategory] = useState<SaleItemCategory>(
    SALE_ITEM_CATEGORY.FRAME,
  );
  const [installmentCount, setInstallmentCount] = useState(0);
  const [loading, setLoading] = useState(Boolean(saleId));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const totals = useMemo(() => saleTotals(draft), [draft]);

  useEffect(() => {
    Promise.all([listCustomers(), getSalesCatalog(), listSalesConsultants()])
      .then(([customerData, catalogData, consultantData]) => {
        setCustomers(customerData);
        setCatalog(catalogData);
        setConsultants(consultantData);
      })
      .catch(() => setMessage('Não foi possível carregar clientes ou catálogo.'));

    if (!saleId) return;
    getSale(saleId)
      .then(async (sale) => {
        setDraft({
          type: SALE_TYPE.QUOTE,
          customerId: sale.customerId,
          sellerName: sale.sellerName || '',
          expectedDelivery: dateInput(sale.expectedDelivery),
          quoteValidUntil: dateInput(sale.quoteValidUntil),
          notes: sale.notes || '',
          discountBasisPoints: basisPointsForDiscount(sale.discountCents, sale.subtotalCents),
          prescriptionId: sale.opticalLink?.prescriptionId || '',
          measurementId: sale.opticalLink?.measurementId || '',
          items: sale.items.map((item) => ({
            ...item,
            discountBasisPoints: basisPointsForDiscount(
              item.discountCents,
              item.quantity * item.unitPriceCents,
            ),
          })),
          payments: sale.payments,
          installments: sale.installments,
        });
        setCustomer(await getSalesCustomer(sale.customerId));
        setInstallmentCount(sale.installments.length);
      })
      .catch((error: unknown) =>
        setMessage(error instanceof Error ? error.message : 'Não foi possível abrir o orçamento.'),
      )
      .finally(() => setLoading(false));
  }, [saleId]);

  useEffect(() => {
    if (!draft.customerId) {
      setCustomer(null);
      return;
    }
    getSalesCustomer(draft.customerId)
      .then(setCustomer)
      .catch(() => setMessage('Não foi possível carregar o perfil óptico do cliente.'));
  }, [draft.customerId]);

  function updateDraft(patch: Partial<SaleDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  function updateItem(index: number, patch: Partial<SaleItem>) {
    setDraft((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    }));
  }

  function addCatalogItem(item: SaleInventoryItem) {
    const text = item.category.toLowerCase();
    const category = text.includes('arma')
      ? SALE_ITEM_CATEGORY.FRAME
      : text.includes('lente')
        ? SALE_ITEM_CATEGORY.LENS
        : SALE_ITEM_CATEGORY.ACCESSORY;
    setDraft((current) => ({
      ...current,
      items: [
        ...current.items,
        {
          inventoryItemId: item.id,
          category,
          description: item.name + ' · ' + item.brand,
          quantity: 1,
          unitPriceCents: Math.round(item.price * 100),
          discountCents: 0,
          discountBasisPoints: 0,
          warrantyMonths: category === SALE_ITEM_CATEGORY.FRAME ? 6 : 3,
          inventoryItem: item,
        },
      ],
    }));
  }

  function addManualItem() {
    setDraft((current) => ({
      ...current,
      items: [...current.items, newManualItem(manualCategory)],
    }));
  }

  function removeItem(index: number) {
    setDraft((current) => ({
      ...current,
      items: current.items.filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  function addPayment(method: SalePaymentMethod = DEFAULT_PAYMENT_METHOD) {
    setDraft((current) => ({
      ...current,
      payments: [...current.payments, { method, amountCents: 0 }],
    }));
  }

  function updatePayment(index: number, patch: { method?: SalePaymentMethod; amountCents?: number }) {
    setDraft((current) => ({
      ...current,
      payments: current.payments.map((payment, paymentIndex) =>
        paymentIndex === index ? { ...payment, ...patch } : payment,
      ),
    }));
  }

  function removePayment(index: number) {
    setDraft((current) => ({
      ...current,
      payments: current.payments.filter((_, paymentIndex) => paymentIndex !== index),
    }));
  }

  function generateInstallments(count: number) {
    setInstallmentCount(count);
    const balance = totals.balanceCents;
    if (!count || !balance) {
      updateDraft({ installments: [] });
      return;
    }
    const base = Math.floor(balance / count);
    const remainder = balance - base * count;
    updateDraft({
      installments: Array.from({ length: count }, (_, index) => ({
        number: index + 1,
        amountCents: base + (index === count - 1 ? remainder : 0),
        dueDate: addMonths(index + 1),
        status: 'PENDING',
      })),
    });
  }

  function validateStep(step: number) {
    if (step === SALE_STEP.CUSTOMER && !draft.customerId) return 'Selecione um cliente.';
    if (
      step === SALE_STEP.PRODUCTS &&
      (!draft.items.length || draft.items.some((item) => !item.description.trim()))
    ) {
      return 'Adicione ao menos um item e revise sua descrição.';
    }
    if (
      step === SALE_STEP.PAYMENT &&
      draft.type === SALE_TYPE.SALE &&
      draft.installments.reduce((sum, item) => sum + item.amountCents, 0) !==
        totals.balanceCents
    ) {
      return 'Distribua todo o saldo restante nas parcelas.';
    }
    return '';
  }

  function nextStep() {
    const error = validateStep(currentStep);
    if (error) {
      setMessage(error);
      return;
    }
    setMessage('');
    setCurrentStep((step) => Math.min(SALE_STEP.REVIEW, step + 1));
  }

  async function submit(type: typeof SALE_TYPE.SALE | typeof SALE_TYPE.QUOTE) {
    if (!draft.customerId || !draft.items.length) {
      setMessage(!draft.customerId ? 'Selecione um cliente.' : 'Adicione ao menos um item.');
      setCurrentStep(!draft.customerId ? SALE_STEP.CUSTOMER : SALE_STEP.PRODUCTS);
      return;
    }
    const installmentTotal = draft.installments.reduce(
      (sum, installment) => sum + installment.amountCents,
      0,
    );
    if (type === SALE_TYPE.SALE && installmentTotal !== totals.balanceCents) {
      setMessage('Distribua todo o saldo restante nas parcelas antes de confirmar.');
      setCurrentStep(SALE_STEP.PAYMENT);
      return;
    }

    setSaving(true);
    setMessage('');
    try {
      const payload = toSalePayload(draft, type);
      if (saleId && type === SALE_TYPE.SALE) await confirmQuote(saleId, payload);
      else if (saleId) await updateQuote(saleId, payload);
      else await createSale(payload);
      navigate('/sales');
    } catch (error) {
      setMessage(
        error instanceof SalesApiError || error instanceof Error
          ? error.message
          : 'Não foi possível salvar a operação.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <SurfaceCard className="grid min-h-[30rem] place-items-center p-8">
        <div className="text-center">
          <Sparkles className="mx-auto animate-pulse text-brandPrimary" />
          <p className="mt-3 text-sm font-semibold text-textSecondary">Abrindo orçamento...</p>
        </div>
      </SurfaceCard>
    );
  }

  return (
    <div className="space-y-5 pb-24 lg:pb-0">
      <PageHeader
        eyebrow={saleId ? 'Retomada comercial' : 'Nova operação'}
        title={
          saleId
            ? 'Retomar orçamento'
            : initialType === SALE_TYPE.QUOTE
              ? 'Novo orçamento'
              : 'Nova venda'
        }
        description="Um fluxo único e seguro para vender rápido sem perder informações ópticas e financeiras."
        actions={
          <Link
            to="/sales"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-textPrimary"
          >
            <ArrowLeft size={16} /> Voltar para vendas
          </Link>
        }
      />

      <SalesStepper currentStep={currentStep} onStepClick={setCurrentStep} />
      <FloatingNotice message={message} onClose={() => setMessage('')} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <SurfaceCard className="min-w-0 p-5 md:p-7">
          <SaleStepPanels
            currentStep={currentStep}
            draft={draft}
            customer={customer}
            customers={customers}
            catalog={catalog}
            consultants={consultants}
            customerSearch={customerSearch}
            catalogSearch={catalogSearch}
            manualCategory={manualCategory}
            installmentCount={installmentCount}
            totals={totals}
            onCustomerSearch={setCustomerSearch}
            onCatalogSearch={setCatalogSearch}
            onManualCategory={setManualCategory}
            onUpdateDraft={updateDraft}
            onUpdateItem={updateItem}
            onAddCatalogItem={addCatalogItem}
            onAddManualItem={addManualItem}
            onRemoveItem={removeItem}
            onAddPayment={addPayment}
            onUpdatePayment={updatePayment}
            onRemovePayment={removePayment}
            onGenerateInstallments={generateInstallments}
          />
        </SurfaceCard>

        <aside className="h-fit xl:sticky xl:top-4">
          <SurfaceCard className="overflow-hidden">
            <div className="bg-brandPrimary p-5 text-white">
              <p className="text-[10px] font-semibold uppercase tracking-[0.35em] text-white/60">
                Resumo da operação
              </p>
              <p className="mt-3 font-display text-3xl font-semibold">{money(totals.totalCents)}</p>
              <p className="mt-1 text-sm text-white/70">{draft.items.length} itens selecionados</p>
            </div>
            <div className="space-y-3 p-5 text-sm">
              <div className="flex justify-between text-textSecondary">
                <span>Subtotal</span>
                <strong className="text-textPrimary">{money(totals.subtotalCents)}</strong>
              </div>
              <div className="flex justify-between text-textSecondary">
                <span>Desconto</span>
                <strong className="text-danger">− {money(totals.discountCents)}</strong>
              </div>
              <div className="flex justify-between border-t border-border pt-3 text-textSecondary">
                <span>Recebido agora</span>
                <strong className="text-success">{money(totals.paidCents)}</strong>
              </div>
              <div className="flex justify-between text-textSecondary">
                <span>A receber</span>
                <strong className="text-warning">{money(totals.balanceCents)}</strong>
              </div>
              <div className="rounded-2xl bg-surface-alt p-3 text-xs leading-5 text-textSecondary">
                <CircleDollarSign size={16} className="mb-2 text-brandPrimary" />
                O saldo parcelado ficará pronto para a futura central de Crediário.
              </div>
            </div>
          </SurfaceCard>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 p-3 backdrop-blur-xl lg:static lg:rounded-[1.75rem] lg:border lg:p-4">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setCurrentStep((step) => Math.max(0, step - 1))}
            disabled={currentStep === 0}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-semibold disabled:opacity-40"
          >
            <ArrowLeft size={16} /> <span className="hidden sm:inline">Anterior</span>
          </button>
          {currentStep === SALE_STEP.REVIEW ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => submit(SALE_TYPE.QUOTE)}
                disabled={saving}
                className="min-h-11 rounded-full border border-brandPrimary px-4 text-sm font-semibold text-brandPrimary"
              >
                Salvar orçamento
              </button>
              <button
                type="button"
                onClick={() => submit(SALE_TYPE.SALE)}
                disabled={saving}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brandPrimary px-5 text-sm font-semibold text-white"
              >
                <CheckCircle2 size={17} />
                {saving ? 'Salvando...' : 'Confirmar venda'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={nextStep}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brandPrimary px-5 text-sm font-semibold text-white"
            >
              Continuar <ArrowRight size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
