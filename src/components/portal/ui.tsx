import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon } from '@/components/ui/Icon';

// This module intentionally groups the portal UI primitives with their shared
// class/tone helpers so feature pages can import them from one place.
/* eslint-disable react-refresh/only-export-components */

const tones: Record<string, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  sky: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  rose: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  orange: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  slate: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  brand: 'bg-brand-red/10 text-brand-red ring-brand-red/20',
  gold: 'bg-brand-gold/20 text-brand-gold-dark ring-brand-gold/40',
};

export function Badge({
  children,
  tone = 'slate',
  className,
}: {
  children: ReactNode;
  tone?: keyof typeof tones | string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset',
        tones[tone] ?? tones.slate,
        className,
      )}
    >
      {children}
    </span>
  );
}

export function statusTone(status: string) {
  switch (status) {
    case 'Paid':
    case 'Accepted':
    case 'Active':
      return 'emerald';
    case 'Part paid':
    case 'Offered':
    case 'Under Review':
      return 'amber';
    case 'Outstanding':
    case 'Declined':
    case 'Withdrawn':
      return 'rose';
    case 'Assessment':
      return 'sky';
    default:
      return 'slate';
  }
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'gold',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: string;
  tone?: 'gold' | 'red' | 'ink' | 'emerald';
}) {
  const toneClass =
    tone === 'red'
      ? 'bg-brand-red/10 text-brand-red'
      : tone === 'ink'
        ? 'bg-brand-ink text-white'
        : tone === 'emerald'
          ? 'bg-emerald-50 text-emerald-600'
          : 'bg-brand-gold/20 text-brand-gold-dark';
  return (
    <div className="rounded-xl border border-black/5 bg-white p-2.5 shadow-sm sm:rounded-2xl sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[9px] font-bold uppercase tracking-wide text-slate-400 sm:text-[11px] sm:tracking-[0.14em]">{label}</p>
          <p className="mt-0.5 truncate font-display text-[15px] font-bold leading-tight text-brand-ink sm:mt-2 sm:text-2xl">{value}</p>
          {hint && <p className="mt-1 hidden text-[11px] text-slate-400 sm:block">{hint}</p>}
        </div>
        <span className={cn('hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:flex', toneClass)}>
          <Icon name={icon} className="h-5 w-5" />
        </span>
      </div>
    </div>
  );
}

export function Panel({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn('min-w-0 rounded-2xl border border-black/5 bg-white shadow-sm', className)}>
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/5 px-5 py-4">
          <div>
            {title && <h2 className="text-sm font-bold text-brand-ink">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-slate-700">{description}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={cn('p-5', bodyClassName)}>{children}</div>
    </section>
  );
}

export function EmptyState({
  icon = 'BookOpen',
  title,
  description,
}: {
  icon?: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-black/10 bg-slate-50/60 px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-slate-400 shadow-sm">
        <Icon name={icon} className="h-6 w-6" />
      </span>
      <p className="mt-3 text-sm font-bold text-brand-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">{description}</p>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center overflow-y-auto bg-brand-ink/50 p-0 backdrop-blur-sm sm:items-center sm:p-6">
      <div className="fixed inset-0 opacity-30 bg-brand-ink cursor-pointer" onClick={onClose} />
      <div
        className={cn(
          'relative w-full rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl',
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg',
        )}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-start justify-between gap-4 border-b border-black/5 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-brand-ink">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-brand-ink"
            aria-label="Close dialog"
          >
            <Icon name="X" className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export const fieldClass =
  'w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm text-brand-ink outline-none transition-colors placeholder:text-slate-300 focus:border-brand-red focus:ring-2 focus:ring-brand-red/15';

export function Field({
  label,
  required,
  hint,
  children,
  className,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 block text-xs font-semibold text-slate-600">
        {label} {required && <span className="text-brand-red">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-slate-500">{hint}</span>}
    </label>
  );
}
