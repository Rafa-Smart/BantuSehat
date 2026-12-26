'use client';

import { useCallback, useState } from 'react';
import { editSoapSections, regenerateSoapAssessment, type SoapSectionEdits } from '@/composition/soap';
import type { SoapRecord } from '@/domain/entities/soap';

export type SoapSectionName = 'subjective' | 'objective' | 'assessment' | 'plan';

/** Satu bagian yang sedang diedit pada satu waktu, plus simpan dan kesimpulan ulang. */
export function useSoapSectionEdit(recordId: string, onUpdated: (record: SoapRecord) => void) {
  const [editing, setEditing] = useState<SoapSectionName | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (action: () => Promise<SoapRecord>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      onUpdated(await action());
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Catatan belum berhasil diperbarui.');
      return false;
    } finally {
      setBusy(false);
    }
  }, [onUpdated]);

  const save = useCallback(async (edits: SoapSectionEdits) => {
    const ok = await run(() => editSoapSections(recordId, edits));
    if (ok) setEditing(null);
    return ok;
  }, [recordId, run]);

  const regenerate = useCallback(() => run(() => regenerateSoapAssessment(recordId)), [recordId, run]);

  return { editing, setEditing, busy, error, dismissError: () => setError(null), save, regenerate };
}

export type SoapSectionEditor = ReturnType<typeof useSoapSectionEdit>;
