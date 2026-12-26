'use client';

import { useCallback, useEffect, useState } from 'react';
import { deleteMeasurementRecord, listMeasurementRecords, type MeasurementRecordDto } from '@/composition/measurements';

export interface HearingHistory {
  history: MeasurementRecordDto[] | null;
  historyError: string | null;
  loadHistory: () => Promise<void>;
  handleDeleteHistory: (recordId: string) => Promise<void>;
}

export function useHearingHistory(): HearingHistory {
  const [history, setHistory] = useState<MeasurementRecordDto[] | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setHistoryError(null);
    try {
      setHistory(await listMeasurementRecords('hearing_screening'));
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : 'Gagal memuat riwayat.');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    listMeasurementRecords('hearing_screening')
      .then((rows) => {
        if (!cancelled) setHistory(rows);
      })
      .catch(() => {
        // Offline or unauthenticated initial mount
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDeleteHistory = async (recordId: string) => {
    try {
      await deleteMeasurementRecord(recordId);
      setHistory((prev) => (prev ? prev.filter((item) => item.id !== recordId) : prev));
    } catch {
      setHistoryError('Gagal menghapus riwayat.');
    }
  };

  return { history, historyError, loadHistory, handleDeleteHistory };
}
