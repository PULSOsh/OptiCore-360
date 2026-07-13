import { useState } from 'react';
import { AlertCircle, ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

import { PageHeader, SurfaceCard } from '../components/PageChrome';
import { apiPath } from '../services/apiBase';
import { apiFetch } from '../services/apiClient';

interface LensFormState {
  supplier: string;
  product: string;
  supplierCode: string;
  lensIndex: string;
  design: string;
  sphereMin: string;
  sphereMax: string;
  cylinderMin: string;
  cylinderMax: string;
  requiresAddition: boolean;
  additionMin: string;
  additionMax: string;
  corridor: string;
  minHeight: string;
  notes: string;
}

interface TreatmentFormState {
  id: string;
  name: string;
  code: string;
  price: string;
}

const initialForm: LensFormState = {
  supplier: '',
  product: '',
  supplierCode: '',
  lensIndex: '1,56',
  design: 'Monofocal',
  sphereMin: '0,00',
  sphereMax: '8,00',
  cylinderMin: '0,00',
  cylinderMax: '4,00',
  requiresAddition: false,
  additionMin: '0,75',
  additionMax: '3,50',
  corridor: '',
  minHeight: '',
  notes: '',
};

const fieldClass =
  'mt-2 min-h-12 w-full rounded-2xl border border-border/80 bg-background px-4 text-sm outline-none transition placeholder:text-textMuted focus:border-brandPrimary focus:ring-4 focus:ring-brandPrimary/10';
const labelClass = 'text-xs font-semibold uppercase tracking-[0.2em] text-textSecondary';

function decimal(value: string) {
  return Number(value.replace(',', '.'));
}

function priceToCents(value: string) {
  const number = Number(value.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(number) ? Math.round(number * 100) : 0;
}

function newTreatment(): TreatmentFormState {
  return {
    id: crypto.randomUUID(),
    name: '',
    code: '',
    price: '',
  };
}

export function NewLens() {
  const navigate = useNavigate();
  const [form, setForm] = useState<LensFormState>(initialForm);
  const [treatments, setTreatments] = useState<TreatmentFormState[]>([
    { id: crypto.randomUUID(), name: 'Antirreflexo', code: '', price: '' },
  ]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function updateForm<Key extends keyof LensFormState>(key: Key, value: LensFormState[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updateTreatment(id: string, patch: Partial<TreatmentFormState>) {
    setTreatments((current) =>
      current.map((treatment) =>
        treatment.id === id ? { ...treatment, ...patch } : treatment,
      ),
    );
  }

  async function save() {
    if (!form.supplier.trim() || !form.product.trim()) {
      setError('Informe o fornecedor e o nome comercial da lente.');
      return;
    }

    const validTreatments = treatments.filter(
      (treatment) => treatment.name.trim() && priceToCents(treatment.price) > 0,
    );
    if (!validTreatments.length) {
      setError('Adicione ao menos um tratamento com preço final maior que zero.');
      return;
    }

    const numericValues = [
      form.lensIndex,
      form.sphereMin,
      form.sphereMax,
      form.cylinderMin,
      form.cylinderMax,
    ].map(decimal);
    if (numericValues.some((value) => !Number.isFinite(value))) {
      setError('Revise as faixas de grau e o índice da lente.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const response = await apiFetch(apiPath('/api/catalog/lenses'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplier: form.supplier.trim(),
          product: form.product.trim(),
          supplierCode: form.supplierCode.trim() || undefined,
          lensIndex: decimal(form.lensIndex),
          design: form.design,
          sphereMin: decimal(form.sphereMin),
          sphereMax: decimal(form.sphereMax),
          cylinderMin: decimal(form.cylinderMin),
          cylinderMax: decimal(form.cylinderMax),
          requiresAddition: form.requiresAddition,
          additionMin: form.requiresAddition ? decimal(form.additionMin) : undefined,
          additionMax: form.requiresAddition ? decimal(form.additionMax) : undefined,
          corridor: form.corridor.trim() || undefined,
          minHeight: form.minHeight ? decimal(form.minHeight) : undefined,
          notes: form.notes.trim() || undefined,
          active: true,
          treatments: validTreatments.map((treatment) => ({
            name: treatment.name.trim(),
            code: treatment.code.trim() || undefined,
            priceCents: priceToCents(treatment.price),
            active: true,
          })),
        }),
      });
      if (!response.ok) throw new Error('Não foi possível salvar esta lente.');
      navigate('/catalog');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Falha ao salvar a lente.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5 pb-28 lg:pb-0">
      <PageHeader
        eyebrow="Catálogo · Lentes"
        title="Cadastrar lente"
        description="Informe a linha técnica, as faixas de grau e os preços finais que serão apresentados ao cliente."
        actions={
          <Link
            to="/catalog"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-textPrimary"
          >
            <ArrowLeft size={16} /> Voltar ao catálogo
          </Link>
        }
      />

      {error ? (
        <div className="flex items-start gap-3 rounded-2xl border border-danger/20 bg-danger/10 p-4 text-sm text-danger">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <SurfaceCard className="p-5 sm:p-7">
        <div className="border-b border-border/70 pb-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.35em] text-textMuted">
            Identificação comercial
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold">Produto e fornecedor</h2>
          <p className="mt-2 text-sm text-textSecondary">
            Use os nomes que a equipe reconhece durante a venda.
          </p>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <label className={labelClass + ' xl:col-span-2'}>
            Fornecedor *
            <input
              value={form.supplier}
              onChange={(event) => updateForm('supplier', event.target.value)}
              placeholder="Ex.: Essilor"
              className={fieldClass}
            />
          </label>
          <label className={labelClass + ' xl:col-span-2'}>
            Nome da lente *
            <input
              value={form.product}
              onChange={(event) => updateForm('product', event.target.value)}
              placeholder="Ex.: Varilux Comfort Max"
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Código do fornecedor
            <input
              value={form.supplierCode}
              onChange={(event) => updateForm('supplierCode', event.target.value)}
              placeholder="Opcional"
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Índice
            <input
              inputMode="decimal"
              value={form.lensIndex}
              onChange={(event) => updateForm('lensIndex', event.target.value)}
              className={fieldClass}
            />
          </label>
          <label className={labelClass + ' sm:col-span-2'}>
            Design
            <select
              value={form.design}
              onChange={(event) => updateForm('design', event.target.value)}
              className={fieldClass}
            >
              <option>Monofocal</option>
              <option>Progressiva</option>
              <option>Ocupacional</option>
              <option>Bifocal</option>
              <option>Solar</option>
            </select>
          </label>
        </div>
      </SurfaceCard>

      <SurfaceCard className="p-5 sm:p-7">
        <div className="border-b border-border/70 pb-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.35em] text-textMuted">
            Compatibilidade óptica
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold">Faixas de grau</h2>
          <p className="mt-2 text-sm text-textSecondary">
            Esses limites serão usados para indicar lentes compatíveis durante a venda.
          </p>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {(
            [
              ['sphereMin', 'Esférico mínimo'],
              ['sphereMax', 'Esférico máximo'],
              ['cylinderMin', 'Cilíndrico mínimo'],
              ['cylinderMax', 'Cilíndrico máximo'],
            ] as const
          ).map(([key, title]) => (
            <label key={key} className={labelClass}>
              {title}
              <input
                inputMode="decimal"
                value={form[key]}
                onChange={(event) => updateForm(key, event.target.value)}
                className={fieldClass}
              />
            </label>
          ))}
        </div>

        <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-surface-alt/60 p-4">
          <input
            type="checkbox"
            checked={form.requiresAddition}
            onChange={(event) => updateForm('requiresAddition', event.target.checked)}
            className="mt-1 h-5 w-5 accent-brandPrimary"
          />
          <span>
            <strong className="block text-sm">Esta lente utiliza adição</strong>
            <span className="mt-1 block text-xs leading-5 text-textSecondary">
              Ative para progressivas, ocupacionais e outras lentes multifocais.
            </span>
          </span>
        </label>

        {form.requiresAddition ? (
          <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <label className={labelClass}>
              Adição mínima
              <input
                inputMode="decimal"
                value={form.additionMin}
                onChange={(event) => updateForm('additionMin', event.target.value)}
                className={fieldClass}
              />
            </label>
            <label className={labelClass}>
              Adição máxima
              <input
                inputMode="decimal"
                value={form.additionMax}
                onChange={(event) => updateForm('additionMax', event.target.value)}
                className={fieldClass}
              />
            </label>
            <label className={labelClass}>
              Corredor
              <input
                value={form.corridor}
                onChange={(event) => updateForm('corridor', event.target.value)}
                placeholder="Ex.: 14, 16 ou 18 mm"
                className={fieldClass}
              />
            </label>
            <label className={labelClass}>
              Altura mínima
              <input
                inputMode="decimal"
                value={form.minHeight}
                onChange={(event) => updateForm('minHeight', event.target.value)}
                placeholder="Em milímetros"
                className={fieldClass}
              />
            </label>
          </div>
        ) : null}
      </SurfaceCard>

      <SurfaceCard className="p-5 sm:p-7">
        <div className="flex flex-col gap-4 border-b border-border/70 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.35em] text-textMuted">
              Preço final ao cliente
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold">Tratamentos disponíveis</h2>
            <p className="mt-2 text-sm text-textSecondary">
              Cadastre uma opção para cada combinação comercializada.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTreatments((current) => [...current, newTreatment()])}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-brandPrimary-soft px-4 text-sm font-semibold text-brandPrimary"
          >
            <Plus size={16} /> Adicionar tratamento
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {treatments.map((treatment, index) => (
            <div
              key={treatment.id}
              className="grid gap-4 rounded-2xl border border-border bg-background p-4 sm:grid-cols-2 xl:grid-cols-[1.4fr_0.8fr_0.8fr_auto]"
            >
              <label className={labelClass}>
                Tratamento {index + 1}
                <input
                  value={treatment.name}
                  onChange={(event) => updateTreatment(treatment.id, { name: event.target.value })}
                  placeholder="Ex.: Filtro azul"
                  className={fieldClass}
                />
              </label>
              <label className={labelClass}>
                Código
                <input
                  value={treatment.code}
                  onChange={(event) => updateTreatment(treatment.id, { code: event.target.value })}
                  placeholder="Opcional"
                  className={fieldClass}
                />
              </label>
              <label className={labelClass}>
                Preço final (R$) *
                <input
                  inputMode="decimal"
                  value={treatment.price}
                  onChange={(event) => updateTreatment(treatment.id, { price: event.target.value })}
                  placeholder="0,00"
                  className={fieldClass}
                />
              </label>
              <button
                type="button"
                aria-label={`Remover tratamento ${index + 1}`}
                disabled={treatments.length === 1}
                onClick={() =>
                  setTreatments((current) =>
                    current.filter((item) => item.id !== treatment.id),
                  )
                }
                className="grid h-12 w-12 place-items-center self-end rounded-2xl text-danger transition hover:bg-danger/10 disabled:opacity-30"
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </div>

        <label className={labelClass + ' mt-6 block'}>
          Observações internas
          <textarea
            rows={4}
            value={form.notes}
            onChange={(event) => updateForm('notes', event.target.value)}
            placeholder="Regras comerciais, laboratório ou observações da linha..."
            className={fieldClass + ' resize-none py-3'}
          />
        </label>
      </SurfaceCard>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 p-3 backdrop-blur-xl lg:static lg:rounded-[1.75rem] lg:border lg:p-4">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <Link
            to="/catalog"
            className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm font-semibold"
          >
            Cancelar
          </Link>
          <button
            type="button"
            disabled={saving}
            onClick={() => void save()}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brandPrimary px-5 text-sm font-semibold text-white disabled:opacity-60"
          >
            <Save size={17} /> {saving ? 'Salvando...' : 'Salvar lente'}
          </button>
        </div>
      </div>
    </div>
  );
}
