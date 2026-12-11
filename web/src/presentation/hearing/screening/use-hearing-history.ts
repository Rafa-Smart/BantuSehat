'use client';

import { useCallback, useEffect, useState } from 'react';
import { deleteMeasurementRecord, listMeasurementRecords, type MeasurementRecordDto } from '@/composition/measurements';

export interface HearingHistory {
  history: MeasurementRecordDto[] | null;
  dinHistory: MeasurementRecordDto[];
  tinnitusHistory: MeasurementRecordDto[];
  historyError: string | null;
  loadHistory: () => Promise<void>;
  handleDeleteHistory: (recordId: string) => Promise<void>;
}

function fetchAllHistory(): Promise<[MeasurementRecordDto[], MeasurementRecordDto[], MeasurementRecordDto[]]> {
  return Promise.all([
    listMeasurementRecords('hearing_screening'),
    listMeasurementRecords('digits_in_noise'),
    listMeasurementRecords('tinnitus_screening'),
  ]);
}

export function useHearingHistory(): HearingHistory {
  const [history, setHistory] = useState<MeasurementRecordDto[] | null>(null);
  const [dinHistory, setDinHistory] = useState<MeasurementRecordDto[]>([]);
  const [tinnitusHistory, setTinnitusHistory] = useState<MeasurementRecordDto[]>([]);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setHistoryError(null);
    try {
      const [pureRows, dinRows, tinRows] = await fetchAllHistory();
      setHistory(pureRows);
      setDinHistory(dinRows);
      setTinnitusHistory(tinRows);
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : 'Gagal memuat riwayat.');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchAllHistory()
      .then(([pureRows, dinRows, tinRows]) => {
        if (cancelled) return;
        setHistory(pureRows);
        setDinHistory(dinRows);
        setTinnitusHistory(tinRows);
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
      setDinHistory((prev) => prev.filter((item) => item.id !== recordId));
      setTinnitusHistory((prev) => prev.filter((item) => item.id !== recordId));
    } catch {
      setHistoryError('Gagal menghapus riwayat.');
    }
  };

  return { history, dinHistory, tinnitusHistory, historyError, loadHistory, handleDeleteHistory };
}
