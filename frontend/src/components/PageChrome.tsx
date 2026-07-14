import type { ReactNode } from 'react';

type PageHeaderProps = {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
};

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className = '',
}: PageHeaderProps) {
  return (
    <div
      className={`rounded-[1.5rem] md:rounded-[2rem] border border-border/70 bg-[linear-gradient(135deg,rgba(255,255,255,0.9),rgba(246,248,247,0.86))] p-4 shadow-[0_24px_70px_-42px_rgba(0,59,59,0.45)] backdrop-blur-xl md:p-7 ${className}`}
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          {eyebrow ? (
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.45em] text-textMuted">
              {eyebrow}
            </p>
          ) : null}
          <h1 className="font-display text-2xl font-semibold tracking-tight text-textPrimary md:text-4xl">
            {title}
          </h1>
          {description ? (
            <p className="mt-3 max-w-2xl text-sm leading-6 text-textSecondary md:text-base">
              {description}
            </p>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-3 [&>button]:min-h-11 [&>button]:justify-center">{actions}</div> : null}
      </div>
    </div>
  );
}

type SurfaceCardProps = {
  children: ReactNode;
  className?: string;
};

export function SurfaceCard({ children, className = '' }: SurfaceCardProps) {
  return (
    <section
      className={`rounded-[1.5rem] md:rounded-[2rem] border border-border/70 bg-surface/95 shadow-[0_24px_70px_-45px_rgba(0,0,0,0.45)] backdrop-blur-xl ${className}`}
    >
      {children}
    </section>
  );
}

type MetricCardProps = {
  label: string;
  value: string;
  detail?: string;
  tone?: 'primary' | 'success' | 'warning' | 'neutral';
  className?: string;
};

export function MetricCard({
  label,
  value,
  detail,
  tone = 'neutral',
  className = '',
}: MetricCardProps) {
  const toneClass =
    tone === 'primary'
      ? 'bg-brandPrimary-soft text-brandPrimary'
      : tone === 'success'
        ? 'bg-success/10 text-success'
        : tone === 'warning'
          ? 'bg-warning/10 text-warning'
          : 'bg-surface-alt text-textPrimary';

  return (
    <SurfaceCard className={`p-4 md:p-5 ${className}`}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-textMuted">
        {label}
      </p>
      <div className="mt-3 flex items-start justify-between gap-4">
        <div>
          <div className="font-display text-2xl font-semibold text-textPrimary md:text-[2.15rem]">
            {value}
          </div>
          {detail ? (
            <p className="mt-2 text-sm leading-5 text-textSecondary">{detail}</p>
          ) : null}
        </div>
        <span className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.25em] ${toneClass}`}>
          Atual
        </span>
      </div>
    </SurfaceCard>
  );
}

type EmptyStateProps = {
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({
  title,
  description,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`rounded-[1.5rem] md:rounded-[1.75rem] border border-dashed border-border/80 bg-background/70 px-4 md:px-6 py-8 md:py-10 text-center ${className}`}
    >
      <h3 className="font-display text-lg font-semibold text-textPrimary">{title}</h3>
      <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-textSecondary">
        {description}
      </p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

