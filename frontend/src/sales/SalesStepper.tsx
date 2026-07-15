import { Check } from 'lucide-react';

import { SALE_STEPS } from './salesForm.types';

interface SalesStepperProps {
  currentStep: number;
  onStepClick: (step: number) => void;
}

export function SalesStepper({ currentStep, onStepClick }: SalesStepperProps) {
  return (
    <nav aria-label="Progresso da venda" className="rounded-[1.75rem] border border-border/70 bg-surface/95 p-3 shadow-[0_18px_45px_-38px_rgba(0,0,0,0.5)]">
      <div className="hidden items-center gap-2 lg:flex">
        {SALE_STEPS.map((step, index) => {
          const complete = index < currentStep;
          const active = index === currentStep;
          return (
            <button
              key={step.label}
              type="button"
              aria-current={active ? 'step' : undefined}
              aria-label={`${step.label}${complete ? ' (Concluída)' : ''}`}
              onClick={() => onStepClick(index)}
              className={
                'flex min-w-0 flex-1 items-center gap-2 rounded-2xl px-3 py-3 text-left transition ' +
                (active
                  ? 'bg-brandPrimary text-white shadow-lg'
                  : complete
                    ? 'bg-brandPrimary-soft text-brandPrimary'
                    : 'text-textMuted hover:bg-surface-alt')
              }
            >
              <span
                className={
                  'grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold ' +
                  (active
                    ? 'bg-white/15 text-white'
                    : complete
                      ? 'bg-brandPrimary text-white'
                      : 'bg-background text-textMuted')
                }
              >
                {complete ? <Check size={15} /> : index + 1}
              </span>
              <span className="truncate text-xs font-semibold">{step.label}</span>
            </button>
          );
        })}
      </div>

      <div className="lg:hidden">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.32em] text-textMuted">
              Etapa {currentStep + 1} de {SALE_STEPS.length}
            </p>
            <p className="mt-1 font-display text-lg font-semibold text-textPrimary">
              {SALE_STEPS[currentStep]?.label}
            </p>
          </div>
          <span className="rounded-full bg-brandPrimary-soft px-3 py-1 text-xs font-bold text-brandPrimary">
            {Math.round(((currentStep + 1) / SALE_STEPS.length) * 100)}%
          </span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-alt">
          <div
            className="h-full rounded-full bg-brandPrimary transition-all"
            style={{ width: ((currentStep + 1) / SALE_STEPS.length) * 100 + '%' }}
          />
        </div>
      </div>
    </nav>
  );
}
