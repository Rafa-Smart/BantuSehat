import type { ReactNode } from 'react';
import { EmptyState } from './empty-state';
import { SpinnerIcon } from './icons';

export interface TabStateBuilderProps {
  isLoading: boolean;
  error?: string | null;
  isEmpty?: boolean;
  onRetry?: () => void;
  loadingFallback?: ReactNode;
  errorFallback?: ReactNode;
  emptyFallback?: ReactNode;
  children: ReactNode;
}

export function TabStateBuilder({
  isLoading,
  error,
  isEmpty = false,
  onRetry,
  loadingFallback,
  errorFallback,
  emptyFallback,
  children,
}: TabStateBuilderProps) {
  if (isLoading) {
    if (loadingFallback) return <>{loadingFallback}</>;

    return (
      <div
        role="status"
        aria-busy="true"
        aria-live="polite"
        className="p-8 rounded-[24px] bg-white/70 backdrop-blur-md border border-white/80 flex flex-col items-center justify-center text-center shadow-xs select-none"
      >
        <SpinnerIcon size={32} className="text-navy-800 animate-spin mb-3" />
        <span className="text-[14px] font-semibold text-text-main">
          Memuat data klinis...
        </span>
      </div>
    );
  }

  if (error) {
    if (errorFallback) return <>{errorFallback}</>;

    return (
      <EmptyState
        severity="error"
        title="Terjadi Kendala"
        description={error}
        action={onRetry ? { label: 'Coba Lagi', onClick: onRetry } : undefined}
      />
    );
  }

  if (isEmpty) {
    if (emptyFallback) return <>{emptyFallback}</>;

    return (
      <EmptyState
        title="Belum Ada Data"
        description="Data klinis belum tersedia untuk kategori ini."
      />
    );
  }

  return <>{children}</>;
}
