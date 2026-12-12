'use client';

import { useEffect, useState } from 'react';
import type { ScreeningHistorySummary, ScreeningRecord } from '@/domain/entities/screening';
import { GetScreeningHistoryUseCase } from '@/domain/usecases/get-screening-history';
import { DeleteScreeningRecordUseCase } from '@/domain/usecases/delete-screening-record';
import type { IScreeningRepository } from '@/domain/repositories/screening-repository';

export function useScreeningHistory(repository: IScreeningRepository) {
  const [records, setRecords] = useState<ScreeningRecord[]>([]);
  const [summary, setSummary] = useState<ScreeningHistorySummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'chronic' | 'mild'>('all');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [reloadKey, setReloadKey] = useState<number>(0);

  // Modal and deletion states
  const [detailRecord, setDetailRecord] = useState<ScreeningRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    const getHistoryUseCase = new GetScreeningHistoryUseCase(repository);
    const mod = moduleFilter !== 'all' ? moduleFilter : undefined;
    const cat = categoryFilter !== 'all' ? categoryFilter : undefined;

    getHistoryUseCase
      .execute(mod, cat)
      .then((result) => {
        if (!ignore) {
          setRecords(result.records);
          setSummary(result.summary);
          setIsLoading(false);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!ignore) {
          const msg = err instanceof Error ? err.message : 'Gagal memuat riwayat pemeriksaan.';
          setError(msg);
          setIsLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [repository, moduleFilter, categoryFilter, reloadKey]);

  const handleReload = () => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  };

  const handleDelete = async (recordId: string) => {
    if (!window.confirm('Hapus riwayat skrining ini secara permanen dari rekam medis Anda?')) {
      return;
    }
    setDeletingId(recordId);
    try {
      const deleteUseCase = new DeleteScreeningRecordUseCase(repository);
      const success = await deleteUseCase.execute(recordId);
      if (success) {
        setRecords((prev) => prev.filter((r) => r.id !== recordId));
        if (summary) {
          setSummary({
            ...summary,
            totalRecords: Math.max(0, summary.totalRecords - 1),
          });
        }
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Gagal menghapus riwayat skrining.');
    } finally {
      setDeletingId(null);
    }
  };

  return {
    records, summary, isLoading, error,
    categoryFilter, setCategoryFilter, moduleFilter, setModuleFilter,
    detailRecord, setDetailRecord, deletingId,
    handleReload, handleDelete,
  };
}
