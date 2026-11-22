import type { ReactNode } from 'react';
import { AlertTriangleIcon, InfoIcon } from './icons';

export type EmptyStateSeverity = 'neutral' | 'info' | 'warning' | 'error';

export interface EmptyStateAction {
  label: string;
  onClick: () => void;
}

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: EmptyStateAction;
  severity?: EmptyStateSeverity;
  highContrast?: boolean;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  severity = 'neutral',
  highContrast = false,
  className = '',
}: EmptyStateProps) {
  const isError = severity === 'error';

  const defaultIcon = isError ? (
    <AlertTriangleIcon size={24} />
  ) : severity === 'warning' ? (
    <AlertTriangleIcon size={24} />
  ) : (
    <InfoIcon size={24} />
  );

  const iconColorClasses = isError
    ? 'bg-rose-100 text-rose-700'
    : severity === 'warning'
    ? 'bg-amber-100 text-amber-700'
    : severity === 'info'
    ? 'bg-sky-100 text-sky-700'
    : 'bg-slate-100 text-slate-600';

  const containerClasses = isError
    ? 'bg-rose-50 border-rose-300 text-rose-950'
    : 'bg-white/80 backdrop-blur-md border-white/90 text-text-main shadow-xs';

  return (
    <div
      role={isError ? 'alert' : undefined}
      aria-live={isError ? 'polite' : undefined}
      className={`rounded-[24px] border p-6 flex flex-col items-center justify-center text-center transition-all ${
        highContrast ? 'bg-white border-2 border-text-main shadow-none' : containerClasses
      } ${className}`}
    >
      <div
        className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 mb-3.5 transition-colors ${
          highContrast ? 'bg-slate-200 text-text-main border border-text-main' : iconColorClasses
        }`}
      >
        {icon ?? defaultIcon}
      </div>

      <h3 className="text-[16px] font-bold leading-tight">{title}</h3>

      {description ? (
        <p className="mt-1.5 text-[13px] leading-relaxed text-text-body max-w-sm">
          {description}
        </p>
      ) : null}

      {action ? (
        <button
          type="button"
          onClick={action.onClick}
          className="mt-4 px-4 py-2 rounded-[14px] bg-navy-800 text-white text-[13.5px] font-semibold hover:bg-navy-900 active:scale-[0.98] transition-all cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-sky-500"
        >
          {action.label}
        </button>
      ) : null}
    </div>
  );
}
