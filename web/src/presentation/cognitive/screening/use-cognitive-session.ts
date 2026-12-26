'use client';

import { useEffect, useState, type RefObject } from 'react';
import {
  createUuidV4,
  deleteMeasurementRecord,
  listMeasurementRecords,
  saveMeasurementRecord,
  type MeasurementRecordDto,
} from '@/composition/measurements';
import type { ReliabilityGrade } from '@/presentation/components/screening-flow-shell';
import type { CognitiveResultView, CognitiveTaskType } from '../cognitive-screening-helpers';

export type AgeBracket = '18-29' | '30-44' | '45-59' | '60+';
export type EducationLevel = 'dasar' | 'menengah' | 'tinggi';

interface CognitiveSavePayload {
  id: string;
  task: string;
  result: Record<string, unknown>;
  reliabilityGrade: ReliabilityGrade;
}

export type SaveCognitiveResult = (
  task: string,
  result: Record<string, unknown>,
  reliabilityGrade: ReliabilityGrade,
  view: CognitiveResultView,
) => Promise<void>;

/** Dependensi bersama yang dipakai setiap hook tugas. */
export interface CognitiveTaskDeps {
  stopAllTasks: () => void;
  setResultView: (view: CognitiveResultView | null) => void;
  saveCognitiveResult: SaveCognitiveResult;
}

/** State sesi bersama: tugas terpilih, demografi, penyimpanan hasil, dan riwayat. */
export function useCognitiveSession(initialTask: CognitiveTaskType = 'reaction') {
  const [selectedTask, setSelectedTask] = useState<CognitiveTaskType>(initialTask);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [ageBracket, setAgeBracket] = useState<AgeBracket>('18-29');
  const [educationLevel, setEducationLevel] = useState<EducationLevel>('tinggi');

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [resultView, setResultView] = useState<CognitiveResultView | null>(null);
  const [history, setHistory] = useState<MeasurementRecordDto[] | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [lastSavePayload, setLastSavePayload] = useState<CognitiveSavePayload | null>(null);

  const loadHistory = async () => {
    setHistoryError(null);
    try {
      const rows = await listMeasurementRecords('cognitive_screening');
      setHistory(rows);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Gagal memuat riwayat.');
    }
  };

  const handleDeleteHistory = async (id: string) => {
    try {
      await deleteMeasurementRecord(id);
      setHistory((prev) => (prev ? prev.filter((item) => item.id !== id) : prev));
    } catch {
      setHistoryError('Gagal menghapus riwayat.');
    }
  };

  const persistCognitivePayload = async (payload: CognitiveSavePayload) => {
    try {
      await saveMeasurementRecord({
        id: payload.id,
        instrument_id: 'cognitive_screening',
        source_type: 'cognitive_task_response',
        measured_at: new Date().toISOString(),
        protocol_version: 'cognitive-non-diagnostic-2.0',
        algorithm_version: 'cognitive-suite-2.0',
        quality_status: 'indicative',
        result: { task: payload.task, ...payload.result },
        metadata: {
          platform: 'web',
          age_confirmed: ageConfirmed,
          age_bracket: ageBracket,
          education_level: educationLevel,
          reliability_grade: payload.reliabilityGrade,
          non_diagnostic: true,
        },
      });
      await loadHistory();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan hasil.');
    } finally {
      setSaving(false);
    }
  };

  const saveCognitiveResult: SaveCognitiveResult = async (task, result, reliabilityGrade, view) => {
    const payload = {
      id: createUuidV4(),
      task,
      result,
      reliabilityGrade,
    };
    setLastSavePayload(payload);
    setSaving(true);
    setSaveError(null);
    setResultView(view);
    await persistCognitivePayload(payload);
  };

  const retrySaveLastResult = async () => {
    const payload = lastSavePayload;
    if (!payload) return;
    setSaving(true);
    setSaveError(null);
    await persistCognitivePayload(payload);
  };

  return {
    selectedTask,
    setSelectedTask,
    ageConfirmed,
    setAgeConfirmed,
    ageBracket,
    setAgeBracket,
    educationLevel,
    setEducationLevel,
    saving,
    saveError,
    setSaveError,
    resultView,
    setResultView,
    history,
    historyError,
    setHistory,
    measurementId: lastSavePayload?.id,
    clearSavedResult: () => setLastSavePayload(null),
    loadHistory,
    handleDeleteHistory,
    saveCognitiveResult,
    retrySaveLastResult,
  };
}

/**
 * Efek mount layar: memuat riwayat awal dan membersihkan timer tugas saat unmount.
 * Dipanggil SETELAH semua hook tugas agar urutan hook dan efek sama dengan layar lama.
 * Dependensinya identitas stabil (setter useState dan objek useRef), jadi efek tetap hanya jalan sekali.
 */
export function useCognitiveMountEffect(
  setHistory: (rows: MeasurementRecordDto[]) => void,
  pvtTimerRef: RefObject<ReturnType<typeof setTimeout> | null>,
  digitTimerRef: RefObject<ReturnType<typeof setInterval> | null>,
  sdmtTimerRef: RefObject<ReturnType<typeof setInterval> | null>,
) {
  useEffect(() => {
    let cancelled = false;
    listMeasurementRecords('cognitive_screening')
      .then((rows) => {
        if (!cancelled) setHistory(rows);
      })
      .catch(() => {
        // Offline or unauthenticated mount
      });
    return () => {
      cancelled = true;
      clearTaskTimers(pvtTimerRef, digitTimerRef, sdmtTimerRef);
    };
  }, [setHistory, pvtTimerRef, digitTimerRef, sdmtTimerRef]);
}

/**
 * Membaca `.current` saat cleanup berjalan (timer terakhir yang dijadwalkan hook tugas).
 * Peringatan exhaustive-deps pada efek pemanggilnya false positive: cleanup memang butuh id timer
 * terbaru, bukan nilai `.current` saat efek dipasang.
 */
function clearTaskTimers(
  pvtTimerRef: RefObject<ReturnType<typeof setTimeout> | null>,
  digitTimerRef: RefObject<ReturnType<typeof setInterval> | null>,
  sdmtTimerRef: RefObject<ReturnType<typeof setInterval> | null>,
) {
  if (pvtTimerRef.current) clearTimeout(pvtTimerRef.current);
  if (digitTimerRef.current) clearInterval(digitTimerRef.current);
  if (sdmtTimerRef.current) clearInterval(sdmtTimerRef.current);
}
