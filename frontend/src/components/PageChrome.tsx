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
      className={`animate-slide-up rounded-[1.5rem] md:rounded-[2rem] border border-border/70 bg-[linear-gradient(135deg,rgba(255,255,255,0.95),rgba(246,248,247,0.85))] p-4 shadow-[0_24px_70px_-35px_rgba(0,59,59,0.5)] backdrop-blur-2xl md:p-7 ${className}`}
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
      className={`animate-slide-up rounded-[1.5rem] md:rounded-[2rem] border border-border/70 bg-surface/95 shadow-[0_20px_50px_-30px_rgba(0,0,0,0.15)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_30px_60px_-30px_rgba(0,0,0,0.25)] ${className}`}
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

  const toneHoverClass =
    tone === 'primary'
      ? 'hover:border-brandPrimary/40 hover:shadow-brandPrimary/10'
      : tone === 'success'
        ? 'hover:border-success/40 hover:shadow-success/10'
        : tone === 'warning'
          ? 'hover:border-warning/40 hover:shadow-warning/10'
          : 'hover:border-border-strong/50 hover:shadow-textPrimary/5';

  return (
    <SurfaceCard className={`group border border-border/70 p-4 md:p-5 transition-all duration-300 ${toneHoverClass} ${className}`}>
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


export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded-md bg-slate-800/50 ${className}`} />
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="w-full space-y-4 py-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center space-x-4">
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-4 w-1/4" />
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ items = 4 }: { items?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: items }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 rounded-xl border border-border/50 bg-surface/30 p-4">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-8 w-16 rounded-lg" />
        </div>
      ))}
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div className="rounded-[1.5rem] border border-border/50 bg-surface/30 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="mt-2 h-3 w-1/2" />
        </div>
        <Skeleton className="h-6 w-16" />
      </div>
      <Skeleton className="mt-4 h-4 w-full" />
      <Skeleton className="mt-2 h-4 w-2/3" />
      
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-12 rounded-xl" />
      </div>
      <div className="mt-4 flex justify-between border-t border-border/50 pt-3">
        <Skeleton className="h-8 w-8 rounded-full" />
        <Skeleton className="h-8 w-20 rounded-full" />
      </div>
    </div>
  );
}
