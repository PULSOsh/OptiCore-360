import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Glasses,
  PackagePlus,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
  WalletCards,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ScheduleConsultant } from '../calendar/schedule.constants';
import { BarcodeScanner } from '../components/BarcodeScanner';
import { lookupBarcode } from '../services/salesApi';

import {
  SALE_PAYMENT_METHOD,
  type Customer,
  type SaleInventoryItem,
  type SaleItem,
  type SaleItemCategory,
  type SalePaymentMethod,
} from '../types';
import { centsToInput, decimalToCents, money } from './SaleComposerPage';
import {
  CATEGORY_LABELS,
  discountCentsFor,
  PAYMENT_LABELS,
  SALE_STEP,
  type SaleDraft,
} from './salesForm.types';

const field =
  'mt-2 w-full rounded-2xl border border-border/80 bg-background px-4 py-3 text-sm outline-none transition focus:border-brandPrimary focus:ring-4 focus:ring-brandPrimary/10';
const label = 'text-xs font-semibold uppercase tracking-[0.2em] text-textSecondary';

interface Totals {
  discountCents: number;
  subtotalCents: number;
  totalCents: number;
  paidCents: number;
  balanceCents: number;
}

interface SaleStepPanelsProps {
  currentStep: number;
  draft: SaleDraft;
  customer: Customer | null;
  customers: Customer[];
  catalog: SaleInventoryItem[];
  consultants: ScheduleConsultant[];
  customerSearch: string;
  catalogSearch: string;
  manualCategory: SaleItemCategory;
  installmentCount: number;
  totals: Totals;
  onCustomerSearch: (value: string) => void;
  onCatalogSearch: (value: string) => void;
  onManualCategory: (value: SaleItemCategory) => void;
  onUpdateDraft: (patch: Partial<SaleDraft>) => void;
  onUpdateItem: (index: number, patch: Partial<SaleItem>) => void;
  onAddCatalogItem: (item: SaleInventoryItem) => void;
  onAddManualItem: () => void;
  onRemoveItem: (index: number) => void;
  onAddPayment: (method?: SalePaymentMethod) => void;
  onUpdatePayment: (
    index: number,
    patch: { method?: SalePaymentMethod; amountCents?: number },
  ) => void;
  onRemovePayment: (index: number) => void;
  onGenerateInstallments: (count: number) => void;
}

function Heading({
  icon: Icon,
  step,
  title,
  description,
}: {
  icon: typeof UserRound;
  step: string;
  title: string;
  description: string;
}) {
  const headingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  return (
    <div
      ref={headingRef}
      tabIndex={-1}
      className="flex items-start gap-4 border-b border-border/70 pb-5 outline-none focus-visible:ring-2 focus-visible:ring-brandPrimary focus-visible:ring-offset-4 focus-visible:ring-offset-surface rounded-lg"
    >
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brandPrimary-soft text-brandPrimary">
        <Icon size={21} />
      </span>
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.35em] text-textMuted">
          {step}
        </p>
        <h2 className="mt-1 font-display text-2xl font-semibold text-textPrimary">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-textSecondary">{description}</p>
      </div>
    </div>
  );
}

export function SaleStepPanels(props: SaleStepPanelsProps) {
  const {
    currentStep,
    draft,
    customer,
    customers,
    catalog,
    customerSearch,
    catalogSearch,
    manualCategory,
    installmentCount,
    totals,
  } = props;
  
  const [showScanner, setShowScanner] = useState(false);
  const [scanMessage, setScanMessage] = useState('');
  const scannerBtnRef = useRef<HTMLButtonElement>(null);

  const handleScan = async (barcode: string) => {
    setScanMessage('Buscando...');
    try {
      const item = await lookupBarcode(barcode);
      props.onAddCatalogItem(item);
      setShowScanner(false);
      setScanMessage('');
    } catch (error) {
      setScanMessage('Item não encontrado ou fora de estoque.');
    }
  };

  if (currentStep === SALE_STEP.CUSTOMER) {
    const filtered = customers.filter((item) =>
      (item.name + ' ' + item.phone).toLowerCase().includes(customerSearch.toLowerCase()),
    );
    return (
      <>
        <Heading
          icon={UserRound}
          step="Etapa 1"
          title="Quem está comprando?"
          description="Localize o cliente para aproveitar cadastro, receita, medidas e histórico."
        />
        <div className="mt-6">
          <label className={label}>Buscar por nome ou WhatsApp</label>
          <div className="relative mt-2">
            <Search
              size={17}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-textMuted"
            />
            <input
              value={customerSearch}
              onChange={(event) => props.onCustomerSearch(event.target.value)}
              placeholder="Ex.: Maria ou (85) 99999-0000"
              className={field + ' mt-0 pl-11'}
            />
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {filtered.slice(0, 10).map((item) => {
              const selected = draft.customerId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => props.onUpdateDraft({ customerId: item.id })}
                  className={
                    'rounded-[1.5rem] border p-4 text-left transition ' +
                    (selected
                      ? 'border-brandPrimary bg-brandPrimary-soft'
                      : 'border-border/70 bg-background hover:border-brandPrimary/30')
                  }
                >
                  <div className="flex justify-between gap-3">
                    <span className="font-display text-lg font-semibold">{item.name}</span>
                    {selected ? <CheckCircle2 size={19} className="text-brandPrimary" /> : null}
                  </div>
                  <p className="mt-1 text-sm text-textSecondary">{item.phone}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(item.tags || []).slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-surface px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-textMuted"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
          <Link
            to="/crm/new"
            className="mt-5 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-brandPrimary"
          >
            <Plus size={16} /> Cadastrar novo cliente
          </Link>
        </div>
      </>
    );
  }

  if (currentStep === SALE_STEP.PRODUCTS) {
    const filtered = catalog.filter((item) =>
      (item.name + ' ' + item.code + ' ' + item.brand)
        .toLowerCase()
        .includes(catalogSearch.toLowerCase()),
    );
    return (
      <>
        <Heading
          icon={PackagePlus}
          step="Etapa 2"
          title="Monte a solução completa"
          description="Separe armação, lentes, tratamentos, acessórios e serviços."
        />
        <div className="mt-6 grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
          <div>
            <div className="flex items-center justify-between">
              <label className={label}>Catálogo e estoque</label>
              <button
                type="button"
                ref={scannerBtnRef}
                onClick={() => { setShowScanner(true); setScanMessage(''); }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brandPrimary transition hover:text-brandPrimary-soft"
              >
                <Search size={14} /> Ler código
              </button>
            </div>
            <input
              value={catalogSearch}
              onChange={(event) => props.onCatalogSearch(event.target.value)}
              placeholder="Produto, código ou marca"
              className={field}
            />
            <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
              {filtered.slice(0, 10).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => props.onAddCatalogItem(item)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border bg-background p-3 text-left hover:border-brandPrimary/30"
                >
                  <span>
                    <strong className="block text-sm">{item.name}</strong>
                    <small className="text-textMuted">
                      {item.brand} · {item.code} · Estoque {item.stock}
                    </small>
                  </span>
                  <strong className="text-brandPrimary">{money(Math.round(item.price * 100))}</strong>
                </button>
              ))}
            </div>
            <div className="mt-4 rounded-2xl border border-dashed border-border bg-surface-alt/50 p-4">
              <div className="flex flex-wrap gap-2">
                {Object.entries(CATEGORY_LABELS).map(([key, text]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => props.onManualCategory(key as SaleItemCategory)}
                    className={
                      'rounded-full px-3 py-2 text-xs font-semibold ' +
                      (manualCategory === key
                        ? 'bg-brandPrimary text-white'
                        : 'bg-surface text-textSecondary')
                    }
                  >
                    {text}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={props.onAddManualItem}
                className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brandPrimary"
              >
                <Plus size={16} /> Item manual
              </button>
            </div>
            {showScanner && (
              <BarcodeScanner
                onScan={handleScan}
                onClose={() => {
                  setShowScanner(false);
                  setTimeout(() => scannerBtnRef.current?.focus(), 0);
                }}
              />
            )}
            {scanMessage && <p className="mt-2 text-xs text-danger">{scanMessage}</p>}
          </div>

          <div className="space-y-3">
            {draft.items.map((item, index) => (
              <div
                key={(item.inventoryItemId || 'manual') + index}
                className="rounded-[1.5rem] border border-border bg-background p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-brandPrimary-soft px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-brandPrimary">
                    {CATEGORY_LABELS[item.category]}
                  </span>
                  <button
                    type="button"
                    aria-label="Remover item"
                    onClick={() => props.onRemoveItem(index)}
                    className="grid h-9 w-9 place-items-center rounded-xl text-danger hover:bg-danger/10"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
                <input
                  value={item.description}
                  onChange={(event) =>
                    props.onUpdateItem(index, { description: event.target.value })
                  }
                  placeholder="Descrição"
                  className={field}
                />
                <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
                  <label className={label}>
                    Qtd.
                    <input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(event) =>
                        props.onUpdateItem(index, {
                          quantity: Math.max(1, Number(event.target.value)),
                        })
                      }
                      className={field}
                    />
                  </label>
                  <label className={label}>
                    Unitário
                    <CurrencyInput
                      cents={item.unitPriceCents}
                      onValueChange={(unitPriceCents) =>
                        props.onUpdateItem(index, { unitPriceCents })
                      }
                    />
                  </label>
                  <label className={label}>
                    Desconto (%)
                    <PercentageInput
                      basisPoints={item.discountBasisPoints ?? 0}
                      onValueChange={(discountBasisPoints) =>
                        props.onUpdateItem(index, { discountBasisPoints })
                      }
                    />
                    <span className="mt-1 block text-xs normal-case tracking-normal text-textMuted">
                      {money(discountCentsFor(item.quantity * item.unitPriceCents, item.discountBasisPoints ?? 0))}
                    </span>
                  </label>
                  <label className={label}>
                    Garantia
                    <input
                      type="number"
                      min="0"
                      value={item.warrantyMonths}
                      onChange={(event) =>
                        props.onUpdateItem(index, {
                          warrantyMonths: Math.max(0, Number(event.target.value)),
                        })
                      }
                      className={field}
                    />
                  </label>
                </div>
              </div>
            ))}
            {!draft.items.length ? (
              <div className="rounded-[1.5rem] border border-dashed border-border px-5 py-12 text-center">
                <PackagePlus className="mx-auto text-textMuted" />
                <p className="mt-3 font-semibold">A venda ainda está vazia</p>
                <p className="mt-1 text-sm text-textSecondary">
                  Escolha no catálogo ou adicione um item manual.
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </>
    );
  }

  if (currentStep === SALE_STEP.OPTICAL) {
    return (
      <>
        <Heading
          icon={Glasses}
          step="Etapa 3"
          title="Vincule os dados ópticos"
          description="Reaproveite receita e medidas do perfil para evitar erros na OS."
        />
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <ChoiceList
            title="Receita"
            emptyLabel="Sem receita vinculada"
            selected={draft.prescriptionId}
            onEmpty={() => props.onUpdateDraft({ prescriptionId: '' })}
            items={(customer?.prescriptions || []).map((item) => ({
              id: item.id || '',
              title: 'Receita · ' + (item.doctor || 'Profissional não informado'),
              detail:
                new Date(item.date).toLocaleDateString('pt-BR') +
                ' · OD ' +
                item.odSpherical +
                ' / OE ' +
                item.oeSpherical,
            }))}
            onSelect={(id) => props.onUpdateDraft({ prescriptionId: id })}
          />
          <ChoiceList
            title="Medição"
            emptyLabel="Preencher depois"
            selected={draft.measurementId}
            onEmpty={() => props.onUpdateDraft({ measurementId: '' })}
            items={(customer?.measurements || []).map((item) => ({
              id: item.id,
              title: item.reference || 'Medição óptica',
              detail:
                'DP ' +
                (item.dp || '—') +
                ' · DNP OD ' +
                (item.dnpOd || '—') +
                ' / OE ' +
                (item.dnpOe || '—'),
            }))}
            onSelect={(id) => props.onUpdateDraft({ measurementId: id })}
          />
        </div>
      </>
    );
  }

  if (currentStep === SALE_STEP.CONDITIONS) {
    return (
      <>
        <Heading
          icon={ShieldCheck}
          step="Etapa 4"
          title="Defina as condições"
          description="Registre responsável, prazos, desconto e observações."
        />
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <label className={label}>
            Vendedor responsável
            <select
              value={draft.sellerName}
              onChange={(event) => props.onUpdateDraft({ sellerName: event.target.value })}
              className={field}
            >
              <option value="">Selecione o vendedor</option>
              {[...props.consultants]
                .sort((left, right) => left.name === 'Sofia Consultora' ? -1 : right.name === 'Sofia Consultora' ? 1 : left.name.localeCompare(right.name))
                .map((consultant) => (
                  <option key={consultant.id} value={consultant.name}>{consultant.name}</option>
                ))}
            </select>
          </label>
          <DateField
            title="Previsão de entrega"
            value={draft.expectedDelivery}
            onChange={(value) => props.onUpdateDraft({ expectedDelivery: value })}
          />
          <DateField
            title="Validade do orçamento"
            value={draft.quoteValidUntil}
            onChange={(value) => props.onUpdateDraft({ quoteValidUntil: value })}
          />
          <label className={label}>
            Desconto geral (%)
            <PercentageInput
              basisPoints={draft.discountBasisPoints}
              onValueChange={(discountBasisPoints) => props.onUpdateDraft({ discountBasisPoints })}
            />
            <span className="mt-1 block text-xs normal-case tracking-normal text-textMuted">
              {money(totals.discountCents)} aplicado após os descontos por item
            </span>
          </label>
          <label className={label + ' md:col-span-2'}>
            Observações para venda e laboratório
            <textarea
              rows={5}
              value={draft.notes}
              onChange={(event) => props.onUpdateDraft({ notes: event.target.value })}
              className={field + ' resize-none'}
              placeholder="Detalhes da montagem, preferências e promessas feitas ao cliente..."
            />
          </label>
        </div>
      </>
    );
  }

  if (currentStep === SALE_STEP.PAYMENT) {
    return (
      <>
        <Heading
          icon={WalletCards}
          step="Etapa 5"
          title="Organize o pagamento"
          description="Combine entrada, formas de pagamento e crediário."
        />
        <div className="mt-6 grid gap-6 xl:grid-cols-2">
          <div>
            <div className="flex items-center justify-between gap-3">
              <label className={label}>Recebido agora</label>
              <button
                type="button"
                onClick={() => props.onAddPayment()}
                className="inline-flex items-center gap-2 rounded-full bg-brandPrimary-soft px-3 py-2 text-xs font-semibold text-brandPrimary"
              >
                <Plus size={14} /> Forma
              </button>
            </div>
            <div className="mt-3 space-y-3">
              {draft.payments.map((payment, index) => (
                <div
                  key={index}
                  className="grid gap-3 rounded-2xl border border-border bg-background p-4 sm:grid-cols-[1fr_0.8fr_auto]"
                >
                  <select
                    value={payment.method}
                    onChange={(event) =>
                      props.onUpdatePayment(index, {
                        method: event.target.value as SalePaymentMethod,
                      })
                    }
                    className={field + ' mt-0'}
                  >
                    {Object.entries(PAYMENT_LABELS)
                      .filter(([method]) => method !== SALE_PAYMENT_METHOD.STORE_CREDIT)
                      .map(([method, text]) => (
                        <option key={method} value={method}>
                          {text}
                        </option>
                      ))}
                  </select>
                  <CurrencyInput
                    cents={payment.amountCents}
                    onValueChange={(amountCents) =>
                      props.onUpdatePayment(index, { amountCents })
                    }
                    className="mt-0"
                    ariaLabel="Valor recebido"
                  />
                  <button
                    type="button"
                    aria-label="Remover pagamento"
                    onClick={() => props.onRemovePayment(index)}
                    className="grid h-11 w-11 place-items-center rounded-xl text-danger hover:bg-danger/10"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
              {!draft.payments.length ? (
                <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-textSecondary">
                  Sem entrada. A venda pode seguir integralmente para o crediário.
                </div>
              ) : null}
            </div>
          </div>

          <div className="rounded-[1.5rem] border border-border bg-surface-alt/55 p-5">
            <div className="flex items-center justify-between">
              <span className="text-sm text-textSecondary">Saldo a organizar</span>
              <strong className="font-display text-2xl text-brandPrimary">
                {money(totals.balanceCents)}
              </strong>
            </div>
            <label className={label + ' mt-5 block'}>
              Número de parcelas
              <select
                value={installmentCount}
                onChange={(event) => props.onGenerateInstallments(Number(event.target.value))}
                className={field}
                disabled={!totals.balanceCents}
              >
                <option value={0}>Sem crediário</option>
                {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((count) => (
                  <option key={count} value={count}>
                    {count}x
                  </option>
                ))}
              </select>
            </label>
            <div className="mt-4 space-y-2">
              {draft.installments.map((installment) => (
                <div
                  key={installment.number}
                  className="flex items-center justify-between rounded-2xl bg-surface p-3"
                >
                  <span className="text-sm text-textSecondary">
                    {installment.number}ª ·{' '}
                    {new Date(installment.dueDate + 'T12:00:00').toLocaleDateString('pt-BR')}
                  </span>
                  <strong>{money(installment.amountCents)}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Heading
        icon={Sparkles}
        step="Etapa 6"
        title="Revise antes de concluir"
        description="Confira cliente, composição, dados ópticos, pagamento e prazo."
      />
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <ReviewCard title="Cliente">
          <strong className="font-display text-xl">{customer?.name || 'Não selecionado'}</strong>
          <span>{customer?.phone}</span>
        </ReviewCard>
        <ReviewCard title="Responsável e entrega">
          <strong>{draft.sellerName}</strong>
          <span>{draft.expectedDelivery || 'Previsão não definida'}</span>
        </ReviewCard>
        <div className="rounded-[1.5rem] border border-border bg-background p-5 md:col-span-2">
          <p className={label}>Composição</p>
          <div className="mt-3 divide-y divide-border">
            {draft.items.map((item, index) => (
              <div key={index} className="flex justify-between gap-4 py-3">
                <div>
                  <strong className="block">{item.description}</strong>
                  <small className="text-textMuted">
                    {CATEGORY_LABELS[item.category]} · {item.quantity} un. · garantia{' '}
                    {item.warrantyMonths} meses
                  </small>
                </div>
                <strong>{money(item.quantity * item.unitPriceCents - discountCentsFor(item.quantity * item.unitPriceCents, item.discountBasisPoints ?? 0))}</strong>
              </div>
            ))}
          </div>
        </div>
        <ReviewCard title="Dados ópticos">
          <strong>{draft.prescriptionId ? 'Receita vinculada' : 'Sem receita vinculada'}</strong>
          <span>{draft.measurementId ? 'Medição vinculada' : 'Medição pendente'}</span>
        </ReviewCard>
        <div className="rounded-[1.5rem] border border-brandPrimary/20 bg-brandPrimary-soft p-5">
          <p className={label}>Condição financeira</p>
          <p className="mt-3 font-display text-3xl font-semibold text-brandPrimary">
            {money(totals.totalCents)}
          </p>
          <div className="mt-2 flex justify-between text-sm">
            <span className="text-success">Entrada {money(totals.paidCents)}</span>
            <span className="text-warning">Saldo {money(totals.balanceCents)}</span>
          </div>
          <p className="mt-2 text-xs text-textSecondary">
            {draft.installments.length
              ? draft.installments.length + ' parcelas no crediário'
              : 'Sem parcelas futuras'}
          </p>
        </div>
      </div>
    </>
  );
}

function ChoiceList({
  title,
  emptyLabel,
  selected,
  onEmpty,
  items,
  onSelect,
}: {
  title: string;
  emptyLabel: string;
  selected: string;
  onEmpty: () => void;
  items: Array<{ id: string; title: string; detail: string }>;
  onSelect: (id: string) => void;
}) {
  return (
    <div>
      <label className={label}>{title}</label>
      <div className="mt-3 space-y-3">
        <button
          type="button"
          onClick={onEmpty}
          className={
            'w-full rounded-2xl border p-4 text-left ' +
            (!selected ? 'border-brandPrimary bg-brandPrimary-soft' : 'border-border bg-background')
          }
        >
          <strong>{emptyLabel}</strong>
          <small className="mt-1 block text-textMuted">Esta informação poderá ser preenchida depois.</small>
        </button>
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            className={
              'w-full rounded-2xl border p-4 text-left ' +
              (selected === item.id
                ? 'border-brandPrimary bg-brandPrimary-soft'
                : 'border-border bg-background')
            }
          >
            <strong>{item.title}</strong>
            <small className="mt-1 block text-textMuted">{item.detail}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

function CurrencyInput({
  cents,
  onValueChange,
  className = '',
  ariaLabel,
}: {
  cents: number;
  onValueChange: (cents: number) => void;
  className?: string;
  ariaLabel?: string;
}) {
  const [text, setText] = useState(() => centsToInput(cents));
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setText(centsToInput(cents));
  }, [cents]);

  return (
    <input
      value={text}
      inputMode="decimal"
      aria-label={ariaLabel}
      onFocus={(event) => {
        focused.current = true;
        event.currentTarget.select();
      }}
      onChange={(event) => {
        const nextText = event.target.value;
        if (!/^[\d.,]*$/.test(nextText)) return;
        setText(nextText);
        onValueChange(decimalToCents(nextText));
      }}
      onBlur={() => {
        focused.current = false;
        const nextCents = decimalToCents(text);
        setText(centsToInput(nextCents));
        onValueChange(nextCents);
      }}
      placeholder="0,00"
      className={field + ' ' + className}
    />
  );
}

function PercentageInput({
  basisPoints,
  onValueChange,
}: {
  basisPoints: number;
  onValueChange: (basisPoints: number) => void;
}) {
  const [text, setText] = useState(() => (basisPoints / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 }));
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setText((basisPoints / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 }));
  }, [basisPoints]);

  return (
    <input
      value={text}
      inputMode="decimal"
      aria-label="Percentual de desconto"
      onFocus={(event) => { focused.current = true; event.currentTarget.select(); }}
      onChange={(event) => {
        const next = event.target.value;
        if (!/^[\d.,]*$/.test(next)) return;
        setText(next);
        const numeric = Number(next.replace(',', '.'));
        if (Number.isFinite(numeric)) onValueChange(Math.max(0, Math.min(10_000, Math.round(numeric * 100))));
      }}
      onBlur={() => {
        focused.current = false;
        const numeric = Number(text.replace(',', '.'));
        const normalized = Number.isFinite(numeric) ? Math.max(0, Math.min(10_000, Math.round(numeric * 100))) : 0;
        onValueChange(normalized);
        setText((normalized / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 }));
      }}
      placeholder="0"
      className={field}
    />
  );
}

function DateField(props: { title: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className={label}>
      {props.title}
      <input
        type="date"
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        className={field}
      />
    </label>
  );
}

function ReviewCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[1.5rem] border border-border bg-background p-5">
      <p className={label}>{title}</p>
      <div className="mt-3 flex flex-col gap-1 text-sm text-textSecondary">{children}</div>
    </div>
  );
}
