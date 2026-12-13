'use client';

import { useState } from 'react';
import { createUuidV4, saveMeasurementRecord } from '@/composition/measurements';

export type PersistMeasurement = (
  instrumentId: string,
  sourceType: string,
  result: Record<string, unknown>,
  label: string,
  extraMeta?: Record<string, unknown>,
  qualityStatus?: 'indicative' | 'fair',
  idOverride?: string,
) => Promise<boolean>;

export function useVisionSave() {
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const persistMeasurement: PersistMeasurement = async (
    instrumentId,
    sourceType,
    result,
    label,
    extraMeta,
    qualityStatus = 'indicative',
    idOverride,
  ) => {
    setSaving(true);
    setSaveMessage(null);
    setSaveError(null);
    try {
      await saveMeasurementRecord({
        id: idOverride ?? createUuidV4(),
        instrument_id: instrumentId,
        source_type: sourceType,
        measured_at: new Date().toISOString(),
        protocol_version: 'vision-suite-v2.0',
        algorithm_version: 'vision-psychometric-2.0',
        quality_status: qualityStatus,
        result,
        metadata: {
          platform: 'web',
          protocol_note: 'Pemeriksaan penglihatan lanjutan v2 bersifat indikatif non-diagnostik.',
          ...extraMeta,
        },
      });
      setSaveMessage(`Hasil ${label} tersimpan.`);
      return true;
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan hasil.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const clearSaveStatus = () => {
    setSaveMessage(null);
    setSaveError(null);
  };

  return { saving, saveMessage, saveError, persistMeasurement, clearSaveStatus };
}
