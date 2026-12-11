import type { ReactNode } from 'react';
import { EmptyState } from './empty-state';
import { LoadingSkeleton } from './loading-skeleton';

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

    return <LoadingSkeleton variant="cards" count={2} label="Memuat data klinis" />;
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
