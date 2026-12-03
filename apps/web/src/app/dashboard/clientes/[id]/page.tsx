'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  api,
  ApiError,
  type CustomerDetail,
  type Frame,
  type Measurement,
  type Lens,
  type CompatibilityResult,
  type Budget,
  type Sale,
  type ServiceOrder,
  type LoyaltyInfo,
  type Warranty,
  type Lead,
  type CrediarioDetail,
} from '@/lib/api';
import { useSetCrumb } from '@/lib/crumb-context';
import { useMe } from '@/lib/me-context';
import { EmptyState } from '@/lib/brand/EmptyState';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';
import { REAL_PAYMENT_METHODS } from '@/lib/payment-plan-fields';
import { NovaReceitaForm } from './nova-receita-form';
import { NovaMedidaForm } from './nova-medida-form';
import { NovoOrcamentoForm } from './novo-orcamento-form';
import { NovaVendaForm } from './nova-venda-form';
import { EditarClienteForm } from './editar-cliente-form';
import { CustomerPrintDocument } from './customer-print-document';

const BUDGET_STATUS: Record<string, { label: string; className: string }> = {
  RASCUNHO: { label: 'Rascunho', className: 'info' },
  ENVIADO: { label: 'Enviado', className: 'attention' },
  APROVADO: { label: 'Aprovado', className: 'ok' },
  RECUSADO: { label: 'Recusado', className: 'critical' },
  EXPIRADO: { label: 'Expirado', className: 'critical' },
  CONVERTIDO: { label: 'Convertido', className: 'ok' },
};

const SALE_STATUS: Record<string, { label: string; className: string }> = {
  ABERTA: { label: 'Aberta', className: 'attention' },
  PARCIAL: { label: 'Pagamento parcial', className: 'attention' },
  PAGA: { label: 'Paga', className: 'ok' },
  CANCELADA: { label: 'Cancelada', className: 'critical' },
};

const OS_STATUS: Record<string, { label: string; className: string }> = {
  AGUARDANDO_LABORATORIO: { label: 'Aguardando laboratório', className: 'attention' },
  EM_MONTAGEM: { label: 'Em montagem', className: 'attention' },
  CONFERENCIA: { label: 'Conferência', className: 'attention' },
  PRONTO_ENTREGA: { label: 'Pronto para entrega', className: 'ok' },
  ENTREGUE: { label: 'Entregue', className: 'ok' },
  CANCELADA: { label: 'Cancelada', className: 'critical' },
};

const OS_STAGE_ORDER = ['AGUARDANDO_LABORATORIO', 'EM_MONTAGEM', 'CONFERENCIA', 'PRONTO_ENTREGA', 'ENTREGUE'];

function nextOsStage(status: string): string | null {
  const index = OS_STAGE_ORDER.indexOf(status);
  if (index === -1 || index === OS_STAGE_ORDER.length - 1) return null;
  return OS_STAGE_ORDER[index + 1];
}

const WARRANTY_TYPE_LABELS: Record<string, string> = {
  GARANTIA: 'Garantia',
  REMAKE: 'Remake',
  AJUSTE: 'Ajuste',
  RECLAMACAO: 'Reclamação',
};

const WARRANTY_STATUS: Record<string, { label: string; className: string }> = {
  ABERTA: { label: 'Aberta', className: 'attention' },
  EM_ANALISE: { label: 'Em análise', className: 'attention' },
  APROVADA: { label: 'Aprovada', className: 'ok' },
  RECUSADA: { label: 'Recusada', className: 'critical' },
  CONCLUIDA: { label: 'Concluída', className: 'ok' },
};

const PAYMENT_METHODS: { value: string; label: string }[] = [
  { value: 'DINHEIRO', label: 'Dinheiro' },
  { value: 'CARTAO_CREDITO', label: 'Cartão de crédito' },
  { value: 'CARTAO_DEBITO', label: 'Cartão de débito' },
  { value: 'PIX', label: 'Pix' },
  { value: 'CREDIARIO', label: 'Crediário' },
  { value: 'BOLETO', label: 'Boleto' },
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

function ageFromBirthDate(birthDate: string | null): number | null {
  if (!birthDate) return null;
  const diff = Date.now() - new Date(birthDate).getTime();
  return Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
}

function isStaleServiceOrderError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 409);
}

function dateInputValue(value: string): string {
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function formatEyeFull(spherical: string | null, cylinder: string | null, axis: number | null) {
  if (!spherical && !cylinder) return 'Sem registro';
  const sph = spherical ? Number(spherical).toFixed(2).replace('.', ',') : '0,00';
  const cyl = cylinder ? Number(cylinder).toFixed(2).replace('.', ',') : '0,00';
  return `${sph} / ${cyl}${axis !== null ? ` × ${axis}` : ''}`;
}

function resolveManufacturingMeasurement(sheet: ServiceOrder, customerId: string, measurements: Measurement[]) {
  const belongsToSheet = (measurement: Measurement) =>
    measurement.customerId === customerId &&
    measurement.tenantId === sheet.tenantId &&
    Boolean(sheet.frameId) &&
    measurement.frameId === sheet.frameId;

  if (sheet.measurementId) {
    const linked = sheet.measurement?.id === sheet.measurementId
      ? sheet.measurement
      : measurements.find((measurement) => measurement.id === sheet.measurementId);
    if (linked && belongsToSheet(linked)) return { measurement: linked, warning: null };
    return {
      measurement: null,
      warning: 'A medida vinculada não está disponível ou não corresponde à armação. Revise a ficha antes de usar a impressão.',
    };
  }

  const saleMeasurements = new Map<string, Measurement>();
  for (const item of sheet.sale?.items ?? []) {
    const measurement = item.measurement;
    if (
      measurement &&
      measurement.customerId === customerId &&
      measurement.tenantId === sheet.tenantId &&
      sheet.frameId &&
      (measurement.frameId === sheet.frameId || (measurement.frameId === null && item.frameId === sheet.frameId))
    ) {
      saleMeasurements.set(measurement.id, measurement);
    }
  }
  if (saleMeasurements.size === 1) return { measurement: [...saleMeasurements.values()][0], warning: null };
  if (saleMeasurements.size > 1) {
    return { measurement: null, warning: 'Esta ficha antiga possui várias medidas possíveis na compra. Edite a ficha e escolha uma medida.' };
  }

  const frameMeasurements = measurements.filter(belongsToSheet);
  if (frameMeasurements.length === 1) return { measurement: frameMeasurements[0], warning: null };
  return {
    measurement: null,
    warning: 'Esta ficha antiga não possui uma medida vinculada de forma segura. Edite a ficha e escolha uma medida.',
  };
}

const TABS = [
  'Visão geral',
  'Receitas',
  'Medidas',
  'Confecção',
  'Orçamentos',
  'Compras',
  'Atendimentos',
  'Financeiro',
  'Documentos',
] as const;
type Tab = (typeof TABS)[number];

export default function ClienteDetailPage() {
  const params = useParams<{ id: string }>();
  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [frames, setFrames] = useState<Frame[]>([]);
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [lenses, setLenses] = useState<Lens[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [serviceOrders, setServiceOrders] = useState<ServiceOrder[]>([]);
  const [osError, setOsError] = useState<string | null>(null);
  const [loyalty, setLoyalty] = useState<LoyaltyInfo | null>(null);
  const [loyaltyError, setLoyaltyError] = useState<string | null>(null);
  const [redeemPoints, setRedeemPoints] = useState('');
  const [showRedeem, setShowRedeem] = useState(false);
  const [warranties, setWarranties] = useState<Warranty[]>([]);
  const [warrantyError, setWarrantyError] = useState<string | null>(null);
  const [openingWarrantyFor, setOpeningWarrantyFor] = useState<string | null>(null);
  const [warrantyType, setWarrantyType] = useState('GARANTIA');
  const [warrantyDescription, setWarrantyDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('Visão geral');
  const [showNewPrescription, setShowNewPrescription] = useState(false);
  const [editingPrescription, setEditingPrescription] = useState<CustomerDetail['prescriptions'][number] | null>(null);
  const [showNewMeasurement, setShowNewMeasurement] = useState(false);
  const [editingMeasurement, setEditingMeasurement] = useState<Measurement | null>(null);
  const [showNewBudget, setShowNewBudget] = useState(false);
  const [showNewSale, setShowNewSale] = useState(false);
  const [showEditCustomer, setShowEditCustomer] = useState(false);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [funnelError, setFunnelError] = useState<string | null>(null);
  const [addingToFunnel, setAddingToFunnel] = useState(false);
  const [prescriptionError, setPrescriptionError] = useState<string | null>(null);
  const [measurementError, setMeasurementError] = useState<string | null>(null);
  const [budgetError, setBudgetError] = useState<string | null>(null);
  const [saleError, setSaleError] = useState<string | null>(null);
  const [editingSaleDateFor, setEditingSaleDateFor] = useState<string | null>(null);
  const [saleDateDraft, setSaleDateDraft] = useState('');
  const [savingSaleDate, setSavingSaleDate] = useState(false);
  const [addingPaymentFor, setAddingPaymentFor] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState('DINHEIRO');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [selectedLensId, setSelectedLensId] = useState('');
  const [compatResult, setCompatResult] = useState<CompatibilityResult | null>(null);
  const [checkingCompat, setCheckingCompat] = useState(false);
  const [credit, setCredit] = useState<CrediarioDetail | null>(null);
  const [creditError, setCreditError] = useState<string | null>(null);
  const [creditLoaded, setCreditLoaded] = useState(false);
  const [editingCredit, setEditingCredit] = useState(false);
  const [creditBlockedInput, setCreditBlockedInput] = useState(false);
  const [payingInstallmentFor, setPayingInstallmentFor] = useState<string | null>(null);
  const [payingInstallmentMethod, setPayingInstallmentMethod] = useState('DINHEIRO');
  const [savingCredit, setSavingCredit] = useState(false);
  const [showNewManufacturingSheet, setShowNewManufacturingSheet] = useState(false);
  const [editingManufacturingSheet, setEditingManufacturingSheet] = useState<ServiceOrder | null>(null);
  const [showArchivedManufacturingSheets, setShowArchivedManufacturingSheets] = useState(false);
  const [manufacturingError, setManufacturingError] = useState<string | null>(null);
  const [manufacturingSaving, setManufacturingSaving] = useState(false);
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState('');
  const [selectedFrameId, setSelectedFrameId] = useState('');
  const [selectedMeasurementId, setSelectedMeasurementId] = useState('');
  const [selectedSaleId, setSelectedSaleId] = useState('');
  const [manufacturingExpectedDate, setManufacturingExpectedDate] = useState('');
  const [manufacturingNotes, setManufacturingNotes] = useState('');
  const [printMode, setPrintMode] = useState<'prescription' | 'measurement' | 'manufacturing' | null>(null);
  const [printSheet, setPrintSheet] = useState<ServiceOrder | null>(null);

  useSetCrumb(customer?.name);

  const me = useMe();

  useEffect(() => {
    const handleAfterPrint = () => { setPrintMode(null); setPrintSheet(null); };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  async function reload() {
    try {
      const { customer } = await api.getCustomer(params.id);
      setCustomer(customer);
      const { measurements } = await api.listMeasurements(params.id);
      setMeasurements(measurements);
      const { budgets } = await api.listBudgets(params.id);
      setBudgets(budgets);
      const { sales } = await api.listSales(params.id);
      setSales(sales);
      const { serviceOrders } = await api.listServiceOrders(params.id);
      setServiceOrders(serviceOrders);
      const { warranties } = await api.listWarranties(params.id);
      setWarranties(warranties);
      api
        .listCustomerLeads(params.id)
        .then((r) => setLeads(r.leads))
        .catch(() => setLeads([]));
      api
        .getLoyalty(params.id)
        .then(setLoyalty)
        .catch(() => setLoyalty(null));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setError('Cliente não encontrado.');
      } else {
        setError('Não foi possível carregar o cliente.');
      }
    }
  }

  useEffect(() => {
    reload();
    api
      .listLenses()
      .then((r) => setLenses(r.lenses))
      .catch(() => setLenses([]));
    api
      .listFrames()
      .then((r) => setFrames(r.frames))
      .catch(() => setFrames([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  useEffect(() => {
    if (tab !== 'Financeiro' || creditLoaded) return;
    setCreditLoaded(true);
    api
      .getCustomerCredit(params.id)
      .then((detail) => {
        setCredit(detail);
        setCreditBlockedInput(detail.creditBlocked);
      })
      .catch((err) => {
        setCreditError(
          err instanceof ApiError && err.status === 403
            ? 'Você não tem permissão para ver os dados financeiros deste cliente.'
            : 'Não foi possível carregar os dados financeiros.',
        );
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, params.id]);

  async function handleSaveCredit() {
    setCreditError(null);
    setSavingCredit(true);
    try {
      await api.updateCustomerCredit(params.id, {
        creditBlocked: creditBlockedInput,
      });
      const detail = await api.getCustomerCredit(params.id);
      setCredit(detail);
      setEditingCredit(false);
    } catch {
      setCreditError('Não foi possível salvar os dados de crediário.');
    } finally {
      setSavingCredit(false);
    }
  }

  async function handlePrint(mode: 'prescription' | 'measurement' | 'manufacturing', sheet?: ServiceOrder) {
    if (mode === 'prescription' && !customer?.prescriptions[0]) return;
    if (mode === 'measurement' && measurements.length === 0) return;
    if (mode === 'manufacturing' && !sheet) return;
    if (mode === 'manufacturing' && sheet) {
      try {
        const [freshOrder, freshMeasurements] = await Promise.all([
          api.getServiceOrder(sheet.id),
          api.listMeasurements(params.id),
        ]);
        setPrintSheet(freshOrder.serviceOrder);
        setMeasurements(freshMeasurements.measurements);
      } catch {
        setManufacturingError('Não foi possível atualizar os dados da ficha para impressão. Tente novamente.');
        return;
      }
    }
    setPrintMode(mode);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => window.print());
    });
  }

  function togglePrescriptionForm() {
    setPrescriptionError(null);
    if (showNewPrescription) {
      setEditingPrescription(null);
    }
    setShowNewPrescription((value) => !value);
  }

  function handleEditPrescription(prescription: CustomerDetail['prescriptions'][number]) {
    setPrescriptionError(null);
    setEditingPrescription(prescription);
    setShowNewPrescription(true);
  }

  async function handleDeletePrescription(prescription: CustomerDetail['prescriptions'][number]) {
    if (!window.confirm('Excluir esta receita definitivamente? Essa ação não pode ser desfeita.')) return;
    setPrescriptionError(null);
    try {
      await api.deletePrescription(prescription.id);
      if (editingPrescription?.id === prescription.id) {
        setEditingPrescription(null);
        setShowNewPrescription(false);
      }
      await reload();
    } catch {
      setPrescriptionError('Não foi possível excluir a receita.');
    }
  }

  function toggleMeasurementForm() {
    setMeasurementError(null);
    if (showNewMeasurement) {
      setEditingMeasurement(null);
    }
    setShowNewMeasurement((value) => !value);
  }

  function handleEditMeasurement(measurement: Measurement) {
    setMeasurementError(null);
    setEditingMeasurement(measurement);
    setShowNewMeasurement(true);
  }

  async function handleDeleteMeasurement(measurement: Measurement) {
    if (serviceOrders.some((order) => order.measurementId === measurement.id)) {
      setMeasurementError('Esta medida está vinculada a uma ficha de confecção e não pode ser excluída.');
      return;
    }
    if (!window.confirm('Excluir estas medidas definitivamente? Essa ação não pode ser desfeita.')) return;
    setMeasurementError(null);
    try {
      await api.deleteMeasurement(measurement.id);
      if (editingMeasurement?.id === measurement.id) {
        setEditingMeasurement(null);
        setShowNewMeasurement(false);
      }
      await reload();
    } catch {
      setMeasurementError('Não foi possível excluir as medidas.');
    }
  }

  async function handleCheckCompatibility() {
    if (!customer || customer.prescriptions.length === 0) return;
    setCheckingCompat(true);
    setCompatResult(null);
    try {
      const latestMeasurement = measurements[0];
      const result = await api.checkCompatibility({
        prescriptionId: customer.prescriptions[0].id,
        lensId: selectedLensId || undefined,
        frameId: latestMeasurement?.frameId ?? undefined,
        measurementId: latestMeasurement?.id,
      });
      setCompatResult(result.result);
    } catch {
      setCompatResult(null);
    } finally {
      setCheckingCompat(false);
    }
  }

  async function handleUpdateBudgetStatus(budgetId: string, status: string) {
    setBudgetError(null);
    try {
      await api.updateBudgetStatus(budgetId, status);
      reload();
    } catch {
      setBudgetError('Não foi possível atualizar o status do orçamento.');
    }
  }

  async function handleConvertBudget(budgetId: string) {
    setBudgetError(null);
    try {
      await api.convertBudgetToSale(budgetId);
      setTab('Compras');
      reload();
    } catch {
      setBudgetError('Não foi possível converter o orçamento em venda.');
    }
  }

  async function handlePayInstallment(installmentId: string, method: string) {
    setCreditError(null);
    try {
      await api.payInstallment(installmentId, { method });
      const detail = await api.getCustomerCredit(params.id);
      setCredit(detail);
      setPayingInstallmentFor(null);
      reload();
    } catch {
      setCreditError('Não foi possível registrar o recebimento da parcela.');
    }
  }

  async function handleAddPayment(saleId: string) {
    setSaleError(null);
    const amount = Number(paymentAmount);
    if (!amount || amount <= 0) {
      setSaleError('Informe um valor de pagamento válido.');
      return;
    }
    try {
      await api.addSalePayment(saleId, { method: paymentMethod, amount });
      setAddingPaymentFor(null);
      setPaymentAmount('');
      reload();
    } catch {
      setSaleError('Não foi possível registrar o pagamento.');
    }
  }

  async function handleCancelSale(saleId: string) {
    setSaleError(null);
    try {
      await api.cancelSale(saleId);
      reload();
    } catch {
      setSaleError('Não foi possível cancelar a venda.');
    }
  }

  function handleEditSaleDate(sale: Sale) {
    setSaleError(null);
    setEditingSaleDateFor(sale.id);
    setSaleDateDraft(dateInputValue(sale.saleDate));
  }

  function handleCancelSaleDate() {
    setEditingSaleDateFor(null);
    setSaleDateDraft('');
  }

  async function handleSaveSaleDate(saleId: string) {
    if (!saleDateDraft) {
      setSaleError('Informe a data da venda.');
      return;
    }
    setSaleError(null);
    setSavingSaleDate(true);
    try {
      await api.updateSaleDate(saleId, saleDateDraft);
      handleCancelSaleDate();
      await reload();
    } catch {
      setSaleError('Não foi possível alterar a data da venda.');
    } finally {
      setSavingSaleDate(false);
    }
  }

  async function handleAddToFunnel() {
    if (!customer) return;
    setFunnelError(null);
    setAddingToFunnel(true);
    try {
      await api.createLeadFromCustomer({ customerId: customer.id });
      reload();
    } catch {
      setFunnelError('Não foi possível adicionar o cliente ao funil comercial.');
    } finally {
      setAddingToFunnel(false);
    }
  }

  async function handleCreateServiceOrder(saleId: string) {
    setOsError(null);
    try {
      await api.createServiceOrder(saleId);
      reload();
    } catch {
      setOsError('Não foi possível abrir a ordem de serviço.');
    }
  }

  async function handleRedeemPoints() {
    setLoyaltyError(null);
    const points = Number(redeemPoints);
    if (!points || points <= 0) {
      setLoyaltyError('Informe uma quantidade de pontos válida.');
      return;
    }
    try {
      await api.redeemLoyaltyPoints(customer!.id, points);
      setShowRedeem(false);
      setRedeemPoints('');
      const info = await api.getLoyalty(customer!.id);
      setLoyalty(info);
    } catch {
      setLoyaltyError('Não foi possível resgatar os pontos. Verifique o saldo disponível.');
    }
  }

  async function handleCreateWarranty(saleId: string) {
    setWarrantyError(null);
    if (!warrantyDescription.trim()) {
      setWarrantyError('Descreva o problema relatado pelo cliente.');
      return;
    }
    try {
      await api.createWarranty(saleId, { type: warrantyType, description: warrantyDescription });
      setOpeningWarrantyFor(null);
      setWarrantyDescription('');
      reload();
    } catch {
      setWarrantyError('Não foi possível abrir o chamado.');
    }
  }

  async function handleWarrantyStatus(id: string, status: string) {
    setWarrantyError(null);
    try {
      await api.updateWarrantyStatus(id, status);
      reload();
    } catch {
      setWarrantyError('Não foi possível atualizar o chamado.');
    }
  }

  async function handleAdvanceServiceOrder(os: ServiceOrder) {
    const next = nextOsStage(os.status);
    if (!next) return;
    if (next === 'ENTREGUE' && !window.confirm('Confirma a entrega desta OS ao cliente? Essa ação não poderá ser desfeita.')) return;
    setOsError(null);
    try {
      await api.updateServiceOrderStatus(os.id, next);
      await reload();
    } catch (err) {
      setOsError('Não foi possível mover a ordem de serviço.');
      if (isStaleServiceOrderError(err)) await reload();
    }
  }

  function resetManufacturingSheetForm(sheet?: ServiceOrder) {
    setSelectedPrescriptionId(sheet?.prescription?.id ?? customer?.prescriptions[0]?.id ?? '');
    setSelectedFrameId(sheet?.frameId ?? '');
    setSelectedMeasurementId(sheet?.measurementId ?? '');
    setSelectedSaleId(sheet?.saleId ?? '');
    setManufacturingExpectedDate(sheet?.expectedDate ? new Date(sheet.expectedDate).toISOString().slice(0, 10) : '');
    setManufacturingNotes(sheet?.notes ?? '');
  }

  function toggleManufacturingSheetForm() {
    setManufacturingError(null);
    if (showNewManufacturingSheet) {
      setEditingManufacturingSheet(null);
    } else {
      resetManufacturingSheetForm();
    }
    setShowNewManufacturingSheet((value) => !value);
  }

  function handleEditManufacturingSheet(sheet: ServiceOrder) {
    setManufacturingError(null);
    resetManufacturingSheetForm(sheet);
    setEditingManufacturingSheet(sheet);
    setShowNewManufacturingSheet(true);
  }

  async function handleSaveManufacturingSheet() {
    setManufacturingError(null);
    if (!selectedPrescriptionId || !selectedFrameId || !selectedMeasurementId) {
      setManufacturingError('Selecione uma receita, uma armação e uma medida compatível para a ficha.');
      return;
    }
    if (!measurements.some((measurement) => measurement.id === selectedMeasurementId && measurement.frameId === selectedFrameId)) {
      setManufacturingError('A medida selecionada não pertence à armação escolhida.');
      return;
    }
    if (!editingManufacturingSheet && !manufacturingExpectedDate) {
      setManufacturingError('Informe a previsão de entrega para abrir uma nova ficha de confecção.');
      return;
    }

    setManufacturingSaving(true);
    try {
      const expectedDate = manufacturingExpectedDate
        ? new Date(`${manufacturingExpectedDate}T12:00:00`).toISOString()
        : null;
      const notes = manufacturingNotes.trim() || null;
      if (editingManufacturingSheet) {
        await api.updateManufacturingSheet(editingManufacturingSheet.id, {
          prescriptionId: selectedPrescriptionId,
          frameId: selectedFrameId,
          measurementId: selectedMeasurementId,
          saleId: selectedSaleId || null,
          expectedDate,
          notes,
        });
      } else {
        await api.createManufacturingSheet(params.id, {
          prescriptionId: selectedPrescriptionId,
          frameId: selectedFrameId,
          measurementId: selectedMeasurementId,
          saleId: selectedSaleId || undefined,
          expectedDate: expectedDate!,
          notes: notes ?? undefined,
        });
      }
      setShowNewManufacturingSheet(false);
      setEditingManufacturingSheet(null);
      await reload();
    } catch (err) {
      if (isStaleServiceOrderError(err)) await reload();
      setManufacturingError(
        err instanceof ApiError && err.code === 'ordem_ja_existe'
          ? 'Esta compra já possui uma ordem de confecção vinculada.'
          : err instanceof ApiError && ['medida_invalida', 'medida_armacao_incompativel'].includes(err.code)
            ? 'A medida não está disponível ou não corresponde à armação. Escolha outra medida.'
            : err instanceof ApiError && err.status === 409
              ? 'A ficha mudou enquanto você editava. Confira os dados atualizados e tente novamente.'
              : 'Não foi possível salvar a ficha de confecção.',
      );
    } finally {
      setManufacturingSaving(false);
    }
  }

  async function handleArchiveManufacturingSheet(sheet: ServiceOrder) {
    const archived = !sheet.archivedAt;
    const action = archived ? 'arquivar' : 'desarquivar';
    if (!window.confirm(`Deseja ${action} esta ficha de confecção?`)) return;
    setManufacturingError(null);
    try {
      await api.archiveManufacturingSheet(sheet.id, archived);
      await reload();
    } catch (err) {
      setManufacturingError(`Não foi possível ${action} a ficha de confecção.`);
      if (isStaleServiceOrderError(err)) await reload();
    }
  }

  async function handleDeleteManufacturingSheet(sheet: ServiceOrder) {
    if (!window.confirm('Excluir esta ficha de confecção definitivamente? Essa ação não pode ser desfeita.')) return;
    setManufacturingError(null);
    try {
      await api.deleteManufacturingSheet(sheet.id);
      if (editingManufacturingSheet?.id === sheet.id) {
        setEditingManufacturingSheet(null);
        setShowNewManufacturingSheet(false);
      }
      await reload();
    } catch (err) {
      setManufacturingError('Não foi possível excluir a ficha de confecção.');
      if (isStaleServiceOrderError(err)) await reload();
    }
  }

  const timeline = useMemo(() => {
    if (!customer) return [];
    const events = [
      {
        date: customer.createdAt,
        title: 'Cliente cadastrado',
        description: `${customer.name} adicionado ao cadastro.`,
      },
      ...customer.prescriptions.map((p) => ({
        date: p.createdAt ?? p.issuedAt,
        title: 'Receita adicionada',
        description: `Receita ${p.professionalName ? `de ${p.professionalName} ` : ''}emitida em ${new Date(
          p.issuedAt,
        ).toLocaleDateString('pt-BR')}.`,
      })),
    ];
    return events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [customer]);

  if (error) {
    return <div className="auth-error">{error}</div>;
  }

  if (!customer) {
    return null;
  }

  const latestPrescription = customer.prescriptions[0];
  const today = new Date();
  const memberSince = new Date(customer.createdAt).getFullYear();
  const age = ageFromBirthDate(customer.birthDate);
  const latestMeasurement = measurements[0];
  const tenantName = me.tenant?.name ?? 'OptiCore 360';
  const unit = me.memberships[0]?.unit;
  const unitName = unit ? (unit.type === 'MATRIZ' ? 'Matriz' : unit.name) : undefined;

  const allManufacturingSheets = serviceOrders.filter((order) => order.source === 'FABRICACAO');
  const activeManufacturingSheets = allManufacturingSheets.filter((order) => !order.archivedAt);
  const archivedManufacturingSheets = allManufacturingSheets.filter((order) => order.archivedAt);
  const manufacturingSheets = showArchivedManufacturingSheets ? archivedManufacturingSheets : activeManufacturingSheets;
  const operationalServiceOrders = serviceOrders.filter((order) => order.source !== 'FABRICACAO');
  const printMeasurement = printSheet ? resolveManufacturingMeasurement(printSheet, customer.id, measurements) : null;
  return (
    <>
      <div className="customer-detail-screen">
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div className="avatar" style={{ width: 64, height: 64, fontSize: 18 }}>
            {initials(customer.name)}
          </div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <h2 style={{ margin: '0 0 5px' }}>{customer.name}</h2>
            <div className="muted">
              {customer.cpf ? `CPF ${customer.cpf} • ` : ''}
              {age !== null ? `${age} anos • ` : ''}
              Cliente desde {memberSince}
            </div>
            <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <span className="status ok">Ativo</span>
              {latestPrescription && (
                <span className="status info">{customer.prescriptions.length} receita(s)</span>
              )}
              {customer.dependents.length > 0 && (
                <span className="status info">{customer.dependents.length} dependente(s)</span>
              )}
            </div>
          </div>
          <div className="actions">
            {leads.some((l) => l.stage !== 'PERDIDO') ? (
              <span className="status info">No funil comercial</span>
            ) : (
              <button className="btn btn-secondary" onClick={handleAddToFunnel} disabled={addingToFunnel}>
                {addingToFunnel ? 'Adicionando...' : 'Adicionar ao funil comercial'}
              </button>
            )}
            <button className="btn btn-secondary" onClick={() => setShowEditCustomer((v) => !v)}>
              {showEditCustomer ? 'Cancelar edição' : 'Editar cliente'}
            </button>
          </div>
        </div>
      </div>

      {funnelError && <div className="auth-error" style={{ marginBottom: 16 }}>{funnelError}</div>}

      {showEditCustomer && (
        <EditarClienteForm
          customer={customer}
          onCancel={() => setShowEditCustomer(false)}
          onSaved={() => {
            setShowEditCustomer(false);
            reload();
          }}
        />
      )}

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t} className={`tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'Visão geral' && (
        <div className="split">
          <div>
            <div className="grid grid-3">
              <div className="card">
                <small className="muted">Receita atual</small>
                {latestPrescription ? (
                  <>
                    <h3 style={{ fontSize: 13 }}>
                      Emitida em {new Date(latestPrescription.issuedAt).toLocaleDateString('pt-BR')}
                    </h3>
                    <div className="prescription-visual">
                      <div className="eye-panel">
                        <b>OD</b>
                        <div>
                          {formatEyeFull(latestPrescription.odSpherical, latestPrescription.odCylinder, latestPrescription.odAxis)}
                        </div>
                      </div>
                      <div className="eye-panel oe">
                        <b>OE</b>
                        <div>
                          {formatEyeFull(latestPrescription.oeSpherical, latestPrescription.oeCylinder, latestPrescription.oeAxis)}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="muted" style={{ fontSize: 12 }}>
                    Nenhuma receita cadastrada.
                  </p>
                )}
              </div>
              <div className="card">
                <small className="muted">Contato</small>
                <p style={{ fontSize: 13, margin: '8px 0 0' }}>{customer.phone ?? 'sem telefone'}</p>
                <p style={{ fontSize: 13, margin: '4px 0 0' }}>{customer.email ?? 'sem e-mail'}</p>
              </div>
              <div className="card">
                <small className="muted">Dependentes</small>
                <p style={{ fontSize: 13, margin: '8px 0 0' }}>
                  {customer.dependents.length === 0
                    ? 'Nenhum cadastrado'
                    : customer.dependents.map((d) => d.name).join(', ')}
                </p>
              </div>
            </div>

            <div className="card" style={{ marginTop: 16 }}>
              <div className="card-title">
                <h3>Linha do tempo</h3>
              </div>
              <div className="timeline">
                {timeline.map((event, i) => (
                  <div className="timeline-item" key={i}>
                    <strong>{event.title}</strong>
                    <p>{event.description}</p>
                    <small className="muted">{new Date(event.date).toLocaleString('pt-BR')}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <aside className="side-panel">
            <div className="card">
              <div className="card-title">
                <h3>Endereço</h3>
              </div>
              <p style={{ fontSize: 12 }}>{customer.address ?? 'Não informado'}</p>
            </div>

            {loyalty && (
              <div className="card" style={{ marginTop: 16 }}>
                <div className="card-title">
                  <h3>Fidelidade</h3>
                  <span className="status ok">{loyalty.pointsBalance} pts</span>
                </div>
                {loyaltyError && <div className="auth-error" style={{ fontSize: 11 }}>{loyaltyError}</div>}
                {showRedeem ? (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'end', flexWrap: 'wrap' }}>
                    <div className="field" style={{ flex: 1, minWidth: 120 }}>
                      <label>Pontos a resgatar</label>
                      <input
                        type="number"
                        min="1"
                        value={redeemPoints}
                        onChange={(e) => setRedeemPoints(e.target.value)}
                      />
                    </div>
                    <button className="btn btn-primary" style={{ width: 'auto', height: 40 }} onClick={handleRedeemPoints}>
                      Confirmar
                    </button>
                    <button
                      className="btn btn-secondary"
                      style={{ width: 'auto', height: 40 }}
                      onClick={() => setShowRedeem(false)}
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 11 }} onClick={() => setShowRedeem(true)}>
                    Resgatar pontos
                  </button>
                )}
              </div>
            )}

            <div className="card" style={{ marginTop: 16 }}>
              <div className="card-title">
                <h3>Consentimentos</h3>
              </div>
              <div className="list-row">
                <span style={{ fontSize: 11 }}>Dados pessoais</span>
                <span />
                <span className="badge">{customer.personalDataConsent}</span>
              </div>
              <div className="list-row">
                <span style={{ fontSize: 11 }}>Dados clínicos</span>
                <span />
                <span className="badge">{customer.clinicalDataConsent}</span>
              </div>
              <div className="list-row">
                <span style={{ fontSize: 11 }}>Marketing</span>
                <span />
                <span className="badge">{customer.marketingConsent}</span>
              </div>
            </div>
          </aside>
        </div>
      )}

      {tab === 'Receitas' && (
        <>
          <div className="page-head" style={{ margin: '0 0 16px' }}>
            <div />
            <div className="actions">
              {latestPrescription && (
                <button className="btn btn-secondary" onClick={() => handlePrint('prescription')}>
                  <OptiCoreIcon name="print" size={16} aria-hidden="true" /> Imprimir receita
                </button>
              )}
              <button className="btn btn-secondary" onClick={togglePrescriptionForm}>
                {showNewPrescription ? (
                  'Cancelar'
                ) : (
                  <>
                    <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova receita
                  </>
                )}
              </button>
            </div>
          </div>

          {prescriptionError && <div className="auth-error" style={{ marginBottom: 16 }}>{prescriptionError}</div>}

          {showNewPrescription && (
            <NovaReceitaForm
              key={editingPrescription?.id ?? 'new-prescription'}
              customerId={customer.id}
              prescription={editingPrescription ?? undefined}
              onCancel={togglePrescriptionForm}
              onCreated={() => {
                setShowNewPrescription(false);
                setEditingPrescription(null);
                reload();
              }}
            />
          )}

          <div className="card table-card">
            {customer.prescriptions.length === 0 ? (
              <EmptyState
                illustration="optical-measurement"
                title="Nenhuma receita cadastrada ainda"
                description="Cadastre a receita óptica atual para habilitar a compatibilidade e a venda consultiva."
                action={
                  <button className="btn btn-secondary" style={{ width: 'auto' }} onClick={() => setShowNewPrescription(true)}>
                    <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova receita
                  </button>
                }
              />
            ) : (
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Emitida em</th>
                      <th>Validade</th>
                      <th>Profissional</th>
                      <th>OD</th>
                      <th>OE</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customer.prescriptions.map((p) => {
                      const expired = p.expiresAt ? new Date(p.expiresAt) < today : false;
                      return (
                        <tr key={p.id}>
                          <td>{new Date(p.issuedAt).toLocaleDateString('pt-BR')}</td>
                          <td>
                            {p.expiresAt ? new Date(p.expiresAt).toLocaleDateString('pt-BR') : '—'}{' '}
                            {expired && <span className="status attention">vencida</span>}
                          </td>
                          <td>{p.professionalName ?? '—'}</td>
                          <td>{formatEyeFull(p.odSpherical, p.odCylinder, p.odAxis)}</td>
                          <td>{formatEyeFull(p.oeSpherical, p.oeCylinder, p.oeAxis)}</td>
                          <td>
                            <div className="actions">
                              <button className="btn btn-secondary" style={{ padding: '5px 9px', fontSize: 11 }} onClick={() => handleEditPrescription(p)}>
                                Editar
                              </button>
                              <button className="btn btn-danger" style={{ padding: '5px 9px', fontSize: 11 }} onClick={() => void handleDeletePrescription(p)}>
                                Excluir
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {tab === 'Medidas' && (
        <>
          <div className="page-head" style={{ margin: '0 0 16px' }}>
            <div />
            <div className="actions">
              {latestMeasurement && (
                <button className="btn btn-secondary" onClick={() => handlePrint('measurement')}>
                  <OptiCoreIcon name="print" size={16} aria-hidden="true" /> Imprimir medidas
                </button>
              )}
              <button className="btn btn-secondary" onClick={toggleMeasurementForm}>
                {showNewMeasurement ? (
                  'Cancelar'
                ) : (
                  <>
                    <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova medida
                  </>
                )}
              </button>
            </div>
          </div>

          {measurementError && <div className="auth-error" style={{ marginBottom: 16 }}>{measurementError}</div>}

          {showNewMeasurement && (
            <NovaMedidaForm
              key={editingMeasurement?.id ?? 'new-measurement'}
              customerId={customer.id}
              measurement={editingMeasurement ?? undefined}
              onCancel={toggleMeasurementForm}
              onCreated={() => {
                setShowNewMeasurement(false);
                setEditingMeasurement(null);
                reload();
              }}
            />
          )}

          {measurements.length === 0 ? (
            <div className="card">
              <EmptyState
                illustration="optical-measurement"
                title="Nenhuma medida cadastrada ainda"
                description="Registre DNP, altura, aro, ponte e diagonal para a montagem correta das lentes."
                action={
                  <button className="btn btn-secondary" style={{ width: 'auto' }} onClick={() => setShowNewMeasurement(true)}>
                    <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova medida
                  </button>
                }
              />
            </div>
          ) : (
            <>
              <div className="card table-card" style={{ marginBottom: 16 }}>
                <div className="table-scroll">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Data</th>
                        <th>Armação</th>
                        <th>DNP OD/OE</th>
                        <th>Altura OD/OE</th>
                        <th>Aro/Ponte</th>
                        <th>Dist. vértice</th>
                        <th>Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {measurements.map((m) => (
                        <tr key={m.id}>
                          <td>{new Date(m.createdAt).toLocaleDateString('pt-BR')}</td>
                          <td>{m.frame ? `${m.frame.brand} ${m.frame.code}` : '—'}</td>
                          <td>
                            {m.dnpOd ? Number(m.dnpOd) : '—'} / {m.dnpOe ? Number(m.dnpOe) : '—'}
                          </td>
                          <td>
                            {m.alturaOd ? Number(m.alturaOd) : '—'} / {m.alturaOe ? Number(m.alturaOe) : '—'}
                          </td>
                          <td>
                            {m.aro ? Number(m.aro) : '—'} / {m.ponte ? Number(m.ponte) : '—'}
                          </td>
                          <td>{m.distanciaVertice ? Number(m.distanciaVertice) : '—'}</td>
                          <td>
                            <div className="actions">
                              <button className="btn btn-secondary" style={{ padding: '5px 9px', fontSize: 11 }} onClick={() => handleEditMeasurement(m)}>
                                Editar
                              </button>
                              <button className="btn btn-danger" style={{ padding: '5px 9px', fontSize: 11 }} onClick={() => void handleDeleteMeasurement(m)}>
                                Excluir
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {customer.prescriptions.length > 0 && (
                <div className="card">
                  <div className="card-title">
                    <h3>Validação de compatibilidade</h3>
                  </div>
                  <div className="form-grid" style={{ marginBottom: 12 }}>
                    <div className="field">
                      <label htmlFor="lens">Lente para validar (opcional)</label>
                      <select id="lens" value={selectedLensId} onChange={(e) => setSelectedLensId(e.target.value)}>
                        <option value="">Nenhuma lente selecionada</option>
                        {lenses.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.manufacturer} {l.line}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <button className="btn btn-secondary" onClick={handleCheckCompatibility} disabled={checkingCompat}>
                    {checkingCompat ? 'Validando...' : 'Validar compatibilidade'}
                  </button>

                  {compatResult && (
                    <div className="compat" style={{ marginTop: 16 }}>
                      <div className="compat-score">{compatResult.score}</div>
                      <div>
                        <b>
                          {compatResult.score >= 80
                            ? 'Combinação recomendada'
                            : compatResult.score >= 50
                              ? 'Atenção a alguns pontos'
                              : 'Combinação não recomendada'}
                        </b>
                        {[...compatResult.notes, ...compatResult.warnings].map((n, i) => (
                          <div key={i} className="muted" style={{ fontSize: 11, marginTop: 3 }}>
                            {n}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}

      {tab === 'Confecção' && (
        <>
          <div className="page-head" style={{ margin: '0 0 16px' }}>
            <div>
              <span className="eyebrow">Produção óptica</span>
              <h2>Ficha de confecção</h2>
              <p className="muted">Organize a montagem do cliente com receita, armação e compra opcional.</p>
            </div>
            <div className="actions">
              <button className="btn btn-secondary" onClick={() => setShowArchivedManufacturingSheets((value) => !value)}>
                {showArchivedManufacturingSheets ? `Ver ativas (${activeManufacturingSheets.length})` : `Arquivadas (${archivedManufacturingSheets.length})`}
              </button>
              <button className="btn btn-primary" onClick={toggleManufacturingSheetForm}>
                <OptiCoreIcon name="add" size={16} aria-hidden="true" />
                {showNewManufacturingSheet ? 'Fechar ficha' : 'Nova ficha'}
              </button>
            </div>
          </div>

          {manufacturingError && <div className="auth-error" style={{ marginBottom: 16 }}>{manufacturingError}</div>}

          {showNewManufacturingSheet && (
            <form
              className="card manufacturing-sheet-builder"
              onSubmit={(event) => {
                event.preventDefault();
                void handleSaveManufacturingSheet();
              }}
            >
              <div className="card-title">
                <div>
                  <h3>{editingManufacturingSheet ? 'Editar ficha de confecção' : 'Montagem personalizada'}</h3>
                  <p className="muted">Selecione receita, armação e a medida daquela armação. A compra é opcional.</p>
                </div>
                <span className="status info">Compra opcional</span>
              </div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="manufacturing-prescription">Receita</label>
                  <select
                    id="manufacturing-prescription"
                    required
                    value={selectedPrescriptionId}
                    onChange={(event) => setSelectedPrescriptionId(event.target.value)}
                  >
                    <option value="">Selecione a receita</option>
                    {customer.prescriptions.map((prescription) => (
                      <option key={prescription.id} value={prescription.id}>
                        {new Date(prescription.issuedAt).toLocaleDateString('pt-BR')} ·{' '}
                        {prescription.professionalName || 'Profissional não informado'} · OD{' '}
                        {formatEyeFull(prescription.odSpherical, prescription.odCylinder, prescription.odAxis)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="manufacturing-frame">Armação</label>
                  <select
                    id="manufacturing-frame"
                    required
                    value={selectedFrameId}
                    onChange={(event) => {
                      const frameId = event.target.value;
                      setSelectedFrameId(frameId);
                      setSelectedMeasurementId((current) =>
                        measurements.some((measurement) => measurement.id === current && measurement.frameId === frameId)
                          ? current
                          : '',
                      );
                    }}
                  >
                    <option value="">Selecione a armação</option>
                    {frames
                      .filter((frame) => frame.status !== 'INATIVA')
                      .map((frame) => (
                        <option key={frame.id} value={frame.id}>
                          {frame.brand} {frame.model ? '· ' + frame.model : ''} · {frame.code}
                          {frame.status !== 'DISPONIVEL' ? ' · ' + frame.status : ''}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="manufacturing-measurement">Medida da armação (obrigatória)</label>
                  <select
                    id="manufacturing-measurement"
                    required
                    disabled={!selectedFrameId}
                    value={selectedMeasurementId}
                    onChange={(event) => setSelectedMeasurementId(event.target.value)}
                  >
                    <option value="">{selectedFrameId ? 'Selecione a medida' : 'Escolha primeiro a armação'}</option>
                    {measurements
                      .filter((measurement) => measurement.frameId === selectedFrameId)
                      .map((measurement) => (
                        <option key={measurement.id} value={measurement.id}>
                          {new Date(measurement.createdAt).toLocaleDateString('pt-BR')} · DNP OD {measurement.dnpOd ?? '—'} · OE {measurement.dnpOe ?? '—'} · altura OD {measurement.alturaOd ?? '—'} · OE {measurement.alturaOe ?? '—'}
                        </option>
                      ))}
                  </select>
                  {selectedFrameId && !measurements.some((measurement) => measurement.frameId === selectedFrameId) && (
                    <p className="muted" style={{ marginTop: 6 }}>
                      Não há medida desta armação. Cadastre uma na aba Medidas antes de salvar a ficha.
                    </p>
                  )}
                </div>
                <div className="field">
                  <label htmlFor="manufacturing-sale">Compra vinculada (opcional)</label>
                  <select id="manufacturing-sale" value={selectedSaleId} onChange={(event) => setSelectedSaleId(event.target.value)}>
                    <option value="">Sem compra vinculada</option>
                    {sales
                      .filter((sale) => sale.status !== 'CANCELADA')
                      .map((sale) => (
                        <option key={sale.id} value={sale.id}>
                          {new Date(sale.saleDate).toLocaleDateString('pt-BR')} ·{' '}
                          {sale.items.map((item) => item.description).join(', ')}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="manufacturing-expected-date">Previsão de entrega {!editingManufacturingSheet && '(obrigatória)'}</label>
                  <input
                    id="manufacturing-expected-date"
                    type="date"
                    required={!editingManufacturingSheet}
                    value={manufacturingExpectedDate}
                    onChange={(event) => setManufacturingExpectedDate(event.target.value)}
                  />
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="manufacturing-notes">Observações de montagem (opcional)</label>
                  <textarea
                    id="manufacturing-notes"
                    rows={3}
                    value={manufacturingNotes}
                    onChange={(event) => setManufacturingNotes(event.target.value)}
                    placeholder="Ex.: lente especial, laboratório, ajustes ou cuidados de montagem"
                  />
                </div>
              </div>
              <div className="actions" style={{ marginTop: 16 }}>
                <button className="btn btn-secondary" type="button" onClick={toggleManufacturingSheetForm}>
                  Cancelar
                </button>
                <button className="btn btn-primary" type="submit" disabled={manufacturingSaving}>
                  {manufacturingSaving ? 'Salvando...' : editingManufacturingSheet ? 'Salvar alterações' : 'Criar ficha de confecção'}
                </button>
              </div>
            </form>
          )}

          {manufacturingSheets.length === 0 ? (
            <div className="card">
              <EmptyState
                illustration="empty-work-orders"
                title={showArchivedManufacturingSheets ? 'Nenhuma ficha arquivada' : 'Nenhuma ficha de confecção ainda'}
                description={showArchivedManufacturingSheets ? 'As fichas arquivadas aparecerão aqui.' : 'Crie a primeira ficha para enviar a montagem do cliente ao laboratório.'}
                action={!showArchivedManufacturingSheets ? (
                  <button className="btn btn-secondary" style={{ width: 'auto' }} onClick={toggleManufacturingSheetForm}>
                    <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova ficha
                  </button>
                ) : undefined}
              />
            </div>
          ) : (
            <div className="card table-card">
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Criada em</th>
                      <th>Receita</th>
                      <th>Armação</th>
                      <th>Medida</th>
                      <th>Compra</th>
                      <th>Status</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {manufacturingSheets.map((sheet) => {
                      const statusInfo = sheet.archivedAt
                        ? { label: 'Arquivada', className: 'info' }
                        : OS_STATUS[sheet.status] ?? { label: sheet.status, className: 'info' };
                      const next = nextOsStage(sheet.status);
                      const resolvedMeasurement = resolveManufacturingMeasurement(sheet, customer.id, measurements);
                      const terminal = sheet.status === 'ENTREGUE' || sheet.status === 'CANCELADA';
                      return (
                        <tr key={sheet.id}>
                          <td>
                            {new Date(sheet.createdAt).toLocaleDateString('pt-BR')}
                            {sheet.expectedDate && (
                              <small className="muted" style={{ display: 'block', marginTop: 3 }}>
                                entrega {new Date(sheet.expectedDate).toLocaleDateString('pt-BR')}
                              </small>
                            )}
                          </td>
                          <td>
                            {sheet.prescription ? (
                              <>
                                {new Date(sheet.prescription.issuedAt).toLocaleDateString('pt-BR')} ·{' '}
                                {sheet.prescription.professionalName || 'sem profissional'}
                              </>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td>
                            {sheet.frame ? (
                              <>
                                <strong>{sheet.frame.brand} {sheet.frame.model ? '· ' + sheet.frame.model : ''}</strong>
                                <small className="muted" style={{ display: 'block', marginTop: 3 }}>{sheet.frame.code}</small>
                              </>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td>
                            {resolvedMeasurement.measurement ? (
                              <>
                                {new Date(resolvedMeasurement.measurement.createdAt).toLocaleDateString('pt-BR')}
                                <small className="muted" style={{ display: 'block', marginTop: 3 }}>
                                  {sheet.measurementId ? 'Vinculada à ficha' : 'Inferida da ficha histórica'}
                                </small>
                              </>
                            ) : (
                              <span className="muted" title={resolvedMeasurement.warning ?? undefined}>
                                Sem medida segura
                                <small style={{ display: 'block', marginTop: 3 }}>Edite para vincular</small>
                              </span>
                            )}
                          </td>
                          <td>
                            {sheet.sale ? (
                              <>
                                <strong>Compra #{sheet.sale.id.slice(0, 8)}</strong>
                                <small className="muted" style={{ display: 'block', marginTop: 3 }}>
                                  {sheet.sale.items.map((item) => item.description).join(', ')}
                                </small>
                              </>
                            ) : (
                              <span className="muted">Não vinculada</span>
                            )}
                          </td>
                          <td><span className={'status ' + statusInfo.className}>{statusInfo.label}</span></td>
                          <td>
                            <div className="actions">
                              <button className="btn btn-secondary" style={{ padding: '5px 9px', fontSize: 11 }} onClick={() => handlePrint('manufacturing', sheet)}>
                                <OptiCoreIcon name="print" size={14} aria-hidden="true" /> Imprimir
                              </button>
                              {!sheet.archivedAt && !terminal && (
                                <button className="btn btn-secondary" style={{ padding: '5px 9px', fontSize: 11 }} onClick={() => handleEditManufacturingSheet(sheet)}>
                                  Editar
                                </button>
                              )}
                              {!sheet.archivedAt && next && (
                                <button
                                  className="btn btn-secondary"
                                  style={{ padding: '5px 9px', fontSize: 11 }}
                                  onClick={() => handleAdvanceServiceOrder(sheet)}
                                >
                                  Avançar para {OS_STATUS[next]?.label.toLowerCase()}
                                </button>
                              )}
                              {!terminal && (
                                <button className="btn btn-secondary" style={{ padding: '5px 9px', fontSize: 11 }} onClick={() => void handleArchiveManufacturingSheet(sheet)}>
                                  {sheet.archivedAt ? 'Desarquivar' : 'Arquivar'}
                                </button>
                              )}
                              {!sheet.archivedAt && !terminal && (
                                <button className="btn btn-danger" style={{ padding: '5px 9px', fontSize: 11 }} onClick={() => void handleDeleteManufacturingSheet(sheet)}>
                                  Excluir
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}


      {tab === 'Orçamentos' && (
        <>
          <div className="page-head" style={{ margin: '0 0 16px' }}>
            <div />
            <div className="actions">
              <button className="btn btn-secondary" onClick={() => setShowNewBudget((v) => !v)}>
                {showNewBudget ? (
                  'Cancelar'
                ) : (
                  <>
                    <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Novo orçamento
                  </>
                )}
              </button>
            </div>
          </div>

          {budgetError && <div className="auth-error">{budgetError}</div>}

          {showNewBudget && (
            <NovoOrcamentoForm
              customerId={customer.id}
              prescriptionId={latestPrescription?.id}
              prescriptions={customer.prescriptions}
              onCreated={() => {
                setShowNewBudget(false);
                reload();
              }}
            />
          )}

          {budgets.length === 0 ? (
            <div className="card">
              <EmptyState
                illustration="no-data"
                title="Nenhum orçamento cadastrado ainda"
                description="Monte um orçamento com alternativas de armação e lente para este cliente."
                action={
                  <button className="btn btn-secondary" style={{ width: 'auto' }} onClick={() => setShowNewBudget(true)}>
                    <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Novo orçamento
                  </button>
                }
              />
            </div>
          ) : (
            <div className="card table-card">
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Itens</th>
                      <th>Total</th>
                      <th>Válido até</th>
                      <th>Status</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {budgets.map((b) => {
                      const statusInfo = BUDGET_STATUS[b.status] ?? { label: b.status, className: 'info' };
                      return (
                        <tr key={b.id}>
                          <td>{new Date(b.createdAt).toLocaleDateString('pt-BR')}</td>
                          <td>{b.items.length} item(ns)</td>
                          <td>{b.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                          <td>{b.validUntil ? new Date(b.validUntil).toLocaleDateString('pt-BR') : '—'}</td>
                          <td>
                            <span className={`status ${statusInfo.className}`}>{statusInfo.label}</span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              {b.status === 'RASCUNHO' && (
                                <button
                                  className="btn btn-secondary"
                                  style={{ padding: '5px 9px', fontSize: 11 }}
                                  onClick={() => handleUpdateBudgetStatus(b.id, 'ENVIADO')}
                                >
                                  Enviar
                                </button>
                              )}
                              {b.status === 'ENVIADO' && (
                                <>
                                  <button
                                    className="btn btn-primary"
                                    style={{ padding: '5px 9px', fontSize: 11 }}
                                    onClick={() => handleUpdateBudgetStatus(b.id, 'APROVADO')}
                                  >
                                    Aprovar
                                  </button>
                                  <button
                                    className="btn-link"
                                    style={{ fontSize: 11 }}
                                    onClick={() => handleUpdateBudgetStatus(b.id, 'RECUSADO')}
                                  >
                                    recusar
                                  </button>
                                </>
                              )}
                              {b.status === 'APROVADO' && (
                                <button
                                  className="btn btn-primary"
                                  style={{ padding: '5px 9px', fontSize: 11 }}
                                  onClick={() => handleConvertBudget(b.id)}
                                >
                                  Converter em venda
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'Compras' && (
        <>
          <div className="page-head" style={{ margin: '0 0 16px' }}>
            <div />
            <div className="actions">
              <button className="btn btn-secondary" onClick={() => setShowNewSale((v) => !v)}>
                {showNewSale ? (
                  'Cancelar'
                ) : (
                  <>
                    <OptiCoreIcon name="pos" size={16} aria-hidden="true" /> Nova venda (PDV)
                  </>
                )}
              </button>
            </div>
          </div>

          {saleError && <div className="auth-error">{saleError}</div>}

          {showNewSale && (
            <NovaVendaForm
              customerId={customer.id}
              prescriptions={customer.prescriptions}
              onCreated={() => {
                setShowNewSale(false);
                reload();
              }}
            />
          )}

          {sales.length === 0 ? (
            <div className="card">
              <EmptyState
                illustration="no-data"
                title="Nenhuma compra registrada ainda"
                description="Aprove um orçamento e converta-o em venda, ou registre uma venda direta."
                action={
                  <button className="btn btn-secondary" style={{ width: 'auto' }} onClick={() => setShowNewSale(true)}>
                    <OptiCoreIcon name="pos" size={16} aria-hidden="true" /> Nova venda (PDV)
                  </button>
                }
              />
            </div>
          ) : (
            <div className="card table-card">
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Itens</th>
                      <th>Total</th>
                      <th>Pago</th>
                      <th>Saldo</th>
                      <th>Status</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sales.map((s) => {
                      const statusInfo = SALE_STATUS[s.status] ?? { label: s.status, className: 'info' };
                      const canPay = s.status === 'ABERTA' || s.status === 'PARCIAL';
                      return (
                        <Fragment key={s.id}>
                          <tr>
                            <td>{new Date(s.saleDate).toLocaleDateString('pt-BR')}</td>
                            <td>{s.items.length} item(ns)</td>
                            <td>{s.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                            <td>{s.paid.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                            <td>{s.balance.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                            <td>
                              <span className={`status ${statusInfo.className}`}>{statusInfo.label}</span>
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                {canPay && (
                                  <button
                                    className="btn btn-primary"
                                    style={{ padding: '5px 9px', fontSize: 11 }}
                                    onClick={() =>
                                      setAddingPaymentFor(addingPaymentFor === s.id ? null : s.id)
                                    }
                                  >
                                    {addingPaymentFor === s.id ? 'Cancelar' : 'Registrar pagamento'}
                                  </button>
                                )}
                                {s.status !== 'CANCELADA' && (
                                  <button className="btn-link" style={{ fontSize: 11 }} onClick={() => handleCancelSale(s.id)}>
                                    cancelar venda
                                  </button>
                                )}
                                <button
                                  className="btn-link"
                                  style={{ fontSize: 11 }}
                                  onClick={() => (editingSaleDateFor === s.id ? handleCancelSaleDate() : handleEditSaleDate(s))}
                                >
                                  {editingSaleDateFor === s.id ? 'fechar data' : 'alterar data'}
                                </button>
                              </div>
                            </td>
                          </tr>
                          {addingPaymentFor === s.id && (
                            <tr>
                              <td colSpan={7}>
                                <div
                                  className="item-row-grid"
                                  style={{ '--item-cols': '1fr 1fr auto', margin: '8px 0' } as React.CSSProperties}
                                >
                                  <div className="field">
                                    <label>Forma de pagamento</label>
                                    <select
                                      value={paymentMethod}
                                      onChange={(e) => setPaymentMethod(e.target.value)}
                                    >
                                      {PAYMENT_METHODS.map((m) => (
                                        <option key={m.value} value={m.value}>
                                          {m.label}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div className="field">
                                    <label>Valor</label>
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={paymentAmount}
                                      onChange={(e) => setPaymentAmount(e.target.value)}
                                    />
                                  </div>
                                  <button
                                    className="btn btn-primary"
                                    type="button"
                                    style={{ width: 'auto', height: 40 }}
                                    onClick={() => handleAddPayment(s.id)}
                                  >
                                    Confirmar
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )}
                          {editingSaleDateFor === s.id && (
                            <tr>
                              <td colSpan={7}>
                                <div
                                  className="item-row-grid"
                                  style={{ '--item-cols': '1fr auto auto', margin: '8px 0' } as React.CSSProperties}
                                >
                                  <div className="field">
                                    <label htmlFor={`sale-date-${s.id}`}>Data da venda</label>
                                    <input
                                      id={`sale-date-${s.id}`}
                                      type="date"
                                      value={saleDateDraft}
                                      onChange={(event) => setSaleDateDraft(event.target.value)}
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    className="btn btn-primary"
                                    style={{ width: 'auto', alignSelf: 'end' }}
                                    onClick={() => void handleSaveSaleDate(s.id)}
                                    disabled={savingSaleDate}
                                  >
                                    {savingSaleDate ? 'Salvando...' : 'Salvar data'}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-secondary"
                                    style={{ width: 'auto', alignSelf: 'end' }}
                                    onClick={handleCancelSaleDate}
                                    disabled={savingSaleDate}
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'Atendimentos' && (
        <>
          {osError && <div className="auth-error">{osError}</div>}

          {(() => {
            const salesWithoutOs = sales.filter(
              (s) => s.status !== 'CANCELADA' && !serviceOrders.some((os) => os.saleId === s.id),
            );
            return salesWithoutOs.length > 0 ? (
              <div className="card" style={{ marginBottom: 16 }}>
                <div className="card-title">
                  <h3>Abrir ordem de serviço</h3>
                </div>
                {salesWithoutOs.map((s) => (
                  <div className="list-row" key={s.id}>
                    <span style={{ fontSize: 11 }}>
                      Venda de {new Date(s.saleDate).toLocaleDateString('pt-BR')} —{' '}
                      {s.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </span>
                    <span />
                    <button
                      className="btn btn-secondary"
                      style={{ padding: '5px 9px', fontSize: 11 }}
                      onClick={() => handleCreateServiceOrder(s.id)}
                    >
                      Abrir OS
                    </button>
                  </div>
                ))}
              </div>
            ) : null;
          })()}

          {operationalServiceOrders.length === 0 ? (
            <div className="card">
              <EmptyState
                illustration="empty-work-orders"
                title="Nenhuma ordem de serviço registrada ainda"
                description="Abra uma OS a partir de uma venda para acompanhar montagem, conferência e entrega."
              />
            </div>
          ) : (
            <div className="card table-card">
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Aberta em</th>
                      <th>Itens</th>
                      <th>Status</th>
                      <th>Entregue em</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {operationalServiceOrders.map((os) => {
                      const statusInfo = OS_STATUS[os.status] ?? { label: os.status, className: 'info' };
                      const next = nextOsStage(os.status);
                      return (
                        <tr key={os.id}>
                          <td>{new Date(os.createdAt).toLocaleDateString('pt-BR')}</td>
                          <td>{os.items?.length ?? os.sale?.items.length ?? 0} item(ns)</td>
                          <td>
                            <span className={`status ${statusInfo.className}`}>{statusInfo.label}</span>
                          </td>
                          <td>{os.deliveredAt ? new Date(os.deliveredAt).toLocaleDateString('pt-BR') : '—'}</td>
                          <td>
                            {next && (
                              <button
                                className="btn btn-secondary"
                                style={{ padding: '5px 9px', fontSize: 11 }}
                                onClick={() => handleAdvanceServiceOrder(os)}
                              >
                                Avançar para {OS_STATUS[next]?.label.toLowerCase()}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="card-title" style={{ marginTop: 24 }}>
            <h3>Pós-venda</h3>
          </div>

          {warrantyError && <div className="auth-error">{warrantyError}</div>}

          {(() => {
            const salesWithoutOpenWarranty = sales.filter((s) => s.status !== 'CANCELADA');
            return salesWithoutOpenWarranty.length > 0 ? (
              <div className="card" style={{ marginBottom: 16 }}>
                <div className="card-title">
                  <h3>Abrir chamado de garantia/remake</h3>
                </div>
                {salesWithoutOpenWarranty.map((s) => (
                  <div key={s.id}>
                    <div className="list-row">
                        <span style={{ fontSize: 11 }}>
                          Venda de {new Date(s.saleDate).toLocaleDateString('pt-BR')} —{' '}
                        {s.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                      </span>
                      <span />
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '5px 9px', fontSize: 11 }}
                        onClick={() => setOpeningWarrantyFor(openingWarrantyFor === s.id ? null : s.id)}
                      >
                        {openingWarrantyFor === s.id ? 'Cancelar' : 'Abrir chamado'}
                      </button>
                    </div>
                    {openingWarrantyFor === s.id && (
                      <div
                        className="item-row-grid"
                        style={{ '--item-cols': '1fr 2fr auto', margin: '8px 0' } as React.CSSProperties}
                      >
                        <div className="field">
                          <label>Tipo</label>
                          <select value={warrantyType} onChange={(e) => setWarrantyType(e.target.value)}>
                            {Object.entries(WARRANTY_TYPE_LABELS).map(([value, label]) => (
                              <option key={value} value={value}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="field">
                          <label>Descrição</label>
                          <input
                            value={warrantyDescription}
                            onChange={(e) => setWarrantyDescription(e.target.value)}
                          />
                        </div>
                        <button
                          className="btn btn-primary"
                          style={{ width: 'auto', height: 40 }}
                          onClick={() => handleCreateWarranty(s.id)}
                        >
                          Abrir
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : null;
          })()}

          {warranties.length === 0 ? (
            <div className="card">
              <EmptyState
                illustration="no-data"
                title="Nenhum chamado de garantia/remake"
                description="Chamados de garantia aberto a partir de uma venda aparecerão aqui."
              />
            </div>
          ) : (
            <div className="card table-card">
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Tipo</th>
                      <th>Descrição</th>
                      <th>Status</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {warranties.map((w) => {
                      const statusInfo = WARRANTY_STATUS[w.status] ?? { label: w.status, className: 'info' };
                      return (
                        <tr key={w.id}>
                          <td>{new Date(w.createdAt).toLocaleDateString('pt-BR')}</td>
                          <td>{WARRANTY_TYPE_LABELS[w.type] ?? w.type}</td>
                          <td>{w.description}</td>
                          <td>
                            <span className={`status ${statusInfo.className}`}>{statusInfo.label}</span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              {w.status === 'ABERTA' && (
                                <button
                                  className="btn btn-secondary"
                                  style={{ padding: '5px 9px', fontSize: 11 }}
                                  onClick={() => handleWarrantyStatus(w.id, 'EM_ANALISE')}
                                >
                                  Analisar
                                </button>
                              )}
                              {w.status === 'EM_ANALISE' && (
                                <>
                                  <button
                                    className="btn btn-primary"
                                    style={{ padding: '5px 9px', fontSize: 11 }}
                                    onClick={() => handleWarrantyStatus(w.id, 'APROVADA')}
                                  >
                                    Aprovar
                                  </button>
                                  <button
                                    className="btn-link"
                                    style={{ fontSize: 11 }}
                                    onClick={() => handleWarrantyStatus(w.id, 'RECUSADA')}
                                  >
                                    recusar
                                  </button>
                                </>
                              )}
                              {w.status === 'APROVADA' && (
                                <button
                                  className="btn btn-primary"
                                  style={{ padding: '5px 9px', fontSize: 11 }}
                                  onClick={() => handleWarrantyStatus(w.id, 'CONCLUIDA')}
                                >
                                  Concluir
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'Documentos' && (
        <div className="card table-card">
          {sales.length === 0 ? (
            <EmptyState
              illustration="upload-files"
              title="Nenhum comprovante disponível ainda"
              description="Comprovantes são gerados automaticamente a partir de vendas."
            />
          ) : (
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Tipo</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.map((s) => (
                    <tr key={s.id}>
                      <td>{new Date(s.saleDate).toLocaleDateString('pt-BR')}</td>
                      <td>Comprovante de venda</td>
                      <td>{s.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                      <td>
                        <span className={`status ${SALE_STATUS[s.status]?.className ?? 'info'}`}>
                          {SALE_STATUS[s.status]?.label ?? s.status}
                        </span>
                      </td>
                      <td>
                        <Link className="btn-link" href={`/dashboard/vendas/${s.id}`}>
                          ver comprovante
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'Financeiro' && (
        <>
          {creditError && <div className="auth-error" style={{ marginBottom: 16 }}>{creditError}</div>}
          {!credit && !creditError ? null : credit && (
            <>
              <div className="grid grid-3" style={{ marginBottom: 16 }}>
                <div className="card">
                  <small className="muted">Exposição atual</small>
                  <h3 style={{ fontSize: 18, margin: '4px 0 0' }}>
                    {credit.exposure.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </h3>
                </div>
              </div>

              <div className="card" style={{ marginBottom: 16 }}>
                <div className="card-title">
                  <h3>Crediário</h3>
                  <span className={`status ${credit.creditBlocked ? 'critical' : 'ok'}`}>
                    {credit.creditBlocked ? 'Bloqueado' : 'Liberado'}
                  </span>
                </div>
                {editingCredit ? (
                  <div className="form-grid">
                    <div className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <input
                        id="credit-blocked"
                        type="checkbox"
                        checked={creditBlockedInput}
                        onChange={(e) => setCreditBlockedInput(e.target.checked)}
                      />
                      <label htmlFor="credit-blocked" style={{ margin: 0 }}>
                        Bloquear crediário deste cliente
                      </label>
                    </div>
                    <div className="actions" style={{ marginLeft: 0 }}>
                      <button className="btn btn-secondary" onClick={() => setEditingCredit(false)}>
                        Cancelar
                      </button>
                      <button className="btn btn-primary" onClick={handleSaveCredit} disabled={savingCredit}>
                        {savingCredit ? 'Salvando...' : 'Salvar'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button className="btn btn-secondary" onClick={() => setEditingCredit(true)}>
                    Editar bloqueio
                  </button>
                )}
              </div>

              <div className="card table-card">
                <div className="card-title" style={{ padding: '14px 16px 0' }}>
                  <h3>Vendas em aberto</h3>
                </div>
                {credit.openSales.length === 0 ? (
                  <div className="empty-state">Nenhuma venda em aberto.</div>
                ) : (
                  <div className="table-scroll">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Total</th>
                          <th>Saldo</th>
                          <th>Vencimento</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {credit.openSales.map((os) => (
                          <Fragment key={os.id}>
                            <tr>
                              <td>{os.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                              <td>{os.balance.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                              <td>
                                {os.installments.length === 0 && (
                                  <>
                                    {os.dueDate ? new Date(os.dueDate).toLocaleDateString('pt-BR') : '—'}{' '}
                                    {os.overdue && <span className="status critical">vencida</span>}
                                  </>
                                )}
                                {os.installments.length > 0 &&
                                  `${os.installments.filter((i) => i.status === 'PAGO').length}/${os.installments.length} parcelas pagas`}
                              </td>
                              <td>
                                <Link className="btn-link" href={`/dashboard/vendas/${os.id}`}>
                                  ver venda
                                </Link>
                              </td>
                            </tr>
                            {os.installments.map((inst) => (
                              <tr key={inst.id} style={{ background: 'rgba(47,143,130,0.04)' }}>
                                <td colSpan={2} style={{ fontSize: 12 }}>
                                  Parcela {inst.number}/{os.installments.length} —{' '}
                                  {inst.amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} — vence{' '}
                                  {new Date(inst.dueDate).toLocaleDateString('pt-BR')}
                                  {inst.status === 'PAGO' ? (
                                    <span className="status ok" style={{ marginLeft: 6 }}>
                                      paga
                                    </span>
                                  ) : inst.overdue ? (
                                    <span className="status critical" style={{ marginLeft: 6 }}>
                                      atrasada
                                    </span>
                                  ) : (
                                    <span className="status attention" style={{ marginLeft: 6 }}>
                                      pendente
                                    </span>
                                  )}
                                </td>
                                <td colSpan={2}>
                                  {inst.status !== 'PAGO' &&
                                    (payingInstallmentFor === inst.id ? (
                                      <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                                        <select
                                          value={payingInstallmentMethod}
                                          onChange={(e) => setPayingInstallmentMethod(e.target.value)}
                                          style={{ height: 28, fontSize: 12 }}
                                        >
                                          {REAL_PAYMENT_METHODS.map((m) => (
                                            <option key={m.value} value={m.value}>
                                              {m.label}
                                            </option>
                                          ))}
                                        </select>
                                        <button
                                          className="btn-link"
                                          onClick={() => handlePayInstallment(inst.id, payingInstallmentMethod)}
                                        >
                                          confirmar
                                        </button>
                                        <button className="btn-link" onClick={() => setPayingInstallmentFor(null)}>
                                          cancelar
                                        </button>
                                      </span>
                                    ) : (
                                      <button className="btn-link" onClick={() => setPayingInstallmentFor(inst.id)}>
                                        receber parcela
                                      </button>
                                    ))}
                                </td>
                              </tr>
                            ))}
                          </Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}

      {tab !== 'Visão geral' &&
        tab !== 'Receitas' &&
        tab !== 'Medidas' &&
        tab !== 'Orçamentos' &&
        tab !== 'Compras' &&
        tab !== 'Atendimentos' &&
        tab !== 'Confecção' &&
        tab !== 'Documentos' &&
        tab !== 'Financeiro' && (
        <div className="card">
          <EmptyState
            illustration="maintenance"
            title="Módulo em construção"
            description="Esta área ainda está em construção e chega em uma próxima fase."
          />
        </div>
      )}
      </div>
      {printMode === 'prescription' && latestPrescription && (
        <CustomerPrintDocument
          mode="prescription"
          customer={customer}
          tenantName={tenantName}
          unitName={unitName}
          prescription={latestPrescription}
        />
      )}
      {printMode === 'measurement' && latestMeasurement && (
        <CustomerPrintDocument
          mode="measurement"
          customer={customer}
          tenantName={tenantName}
          unitName={unitName}
          measurement={latestMeasurement}
        />
      )}
      {printMode === 'manufacturing' && printSheet && (
        <CustomerPrintDocument
          mode="manufacturing"
          customer={customer}
          tenantName={tenantName}
          unitName={unitName}
          sheet={printSheet}
          prescription={printSheet.prescription ?? undefined}
          measurement={printMeasurement?.measurement ?? undefined}
          measurementWarning={printMeasurement?.warning ?? undefined}
        />
      )}
    </>
  );
}
