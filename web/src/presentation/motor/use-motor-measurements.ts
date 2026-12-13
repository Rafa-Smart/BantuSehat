'use client';

import { useEffect, useRef, useState } from 'react';
import {
  deleteMeasurementRecord,
  listMeasurementRecords,
  saveMeasurementRecord,
  type MeasurementRecordDto,
} from '@/composition/measurements';
import type { MotorSavePayload } from '@/domain/services/motor-screening-records';

/** Riwayat pengukuran motorik (muat + hapus) dan penyimpanan hasil dengan simpan ulang. */
export function useMotorMeasurements() {
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [history, setHistory] = useState<MeasurementRecordDto[] | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const lastSaveRef = useRef<MotorSavePayload | null>(null);

  const loadHistory = async () => {
    setHistoryError(null);
    try {
      const [sp, tp, romberg] = await Promise.all([
        listMeasurementRecords('spiral_drawing', 6),
        listMeasurementRecords('finger_tapping', 6),
        listMeasurementRecords('balance_romberg', 6),
      ]);
      const merged = [...sp, ...tp, ...romberg].sort((a, b) => b.measured_at.localeCompare(a.measured_at));
      setHistory(merged);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Gagal memuat riwayat.');
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const handleDeleteHistory = async (id: string) => {
    try {
      await deleteMeasurementRecord(id);
      setHistory((prev) => (prev ? prev.filter((item) => item.id !== id) : prev));
    } catch {
      setHistoryError('Gagal menghapus riwayat.');
    }
  };

  const persistMotorMeasurement = async (payload: MotorSavePayload) => {
    lastSaveRef.current = payload;
    setSaving(true);
    setSaveError(null);
    try {
      await saveMeasurementRecord({
        id: payload.id,
        instrument_id: payload.instrument_id,
        source_type: payload.source_type,
        measured_at: new Date().toISOString(),
        protocol_version: 'motor-suite-v2.0',
        algorithm_version: 'motor-kinematics-2.0',
        quality_status: 'indicative',
        result: payload.result,
        metadata: payload.metadata,
      });
      await loadHistory();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan hasil motorik.');
    } finally {
      setSaving(false);
    }
  };

  const retrySaveLastResult = async () => {
    if (!lastSaveRef.current) return;
    await persistMotorMeasurement(lastSaveRef.current);
  };

  return {
    saving,
    saveError,
    setSaveError,
    history,
    historyError,
    lastSaveRef,
    loadHistory,
    handleDeleteHistory,
    persistMotorMeasurement,
    retrySaveLastResult,
  };
}
