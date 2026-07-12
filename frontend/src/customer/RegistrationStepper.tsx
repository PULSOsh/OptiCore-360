import { Check } from 'lucide-react';

import type { RegistrationStep } from './customerForm.types';

const STEPS = ['Dados pessoais', 'Endereço', 'Perfil óptico', 'Revisão'];

interface RegistrationStepperProps {
  currentStep: RegistrationStep;
  onSelect(step: RegistrationStep): void;
}

export function RegistrationStepper({ currentStep, onSelect }: RegistrationStepperProps) {
  return (
    <div className="rounded-3xl border border-border/70 bg-surface p-3 shadow-sm sm:p-4">
      <div className="hidden items-center gap-2 md:flex">
        {STEPS.map((label, index) => {
          const done = index < currentStep;
          const active = index === currentStep;
          return (
            <div key={label} className="flex min-w-0 flex-1 items-center gap-2">
              <button
                type="button"
                onClick={() => index <= currentStep && onSelect(index as RegistrationStep)}
                className={`flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-3 py-3 text-left transition ${
                  active ? 'bg-brandPrimary text-white' : done ? 'bg-brandPrimary/10 text-brandPrimary' : 'text-textMuted'
                }`}
              >
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold ${active ? 'bg-white/20' : 'bg-surface-alt'}`}>
                  {done ? <Check size={15} /> : index + 1}
                </span>
                <span className="truncate text-xs font-semibold uppercase tracking-[0.16em]">{label}</span>
              </button>
              {index < STEPS.length - 1 ? <span className="h-px w-4 shrink-0 bg-border" /> : null}
            </div>
          );
        })}
      </div>

      <div className="md:hidden">
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-[0.2em] text-textMuted">
          <span>Etapa {currentStep + 1} de {STEPS.length}</span>
          <span className="text-brandPrimary">{STEPS[currentStep]}</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-alt">
          <div
            className="h-full rounded-full bg-brandPrimary transition-all"
            style={{ width: `${((currentStep + 1) / STEPS.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}

