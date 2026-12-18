'use client';

import { useCallback, useState } from 'react';

interface SavedSoapRecord {
  readonly consultationId: string;
  readonly recordId: string;
}

/**
 * Menyimpan id rekam SOAP yang dibuat dari percakapan aktif. Id hanya berlaku untuk
 * percakapan yang sama; begitu pengguna pindah konsultasi, id tidak ikut terkirim.
 */
export function useChatSoapRecord(consultationId: string | undefined) {
  const [saved, setSaved] = useState<SavedSoapRecord | null>(null);

  const recordIdFor = saved && consultationId && saved.consultationId === consultationId
    ? saved.recordId
    : undefined;

  const rememberSavedRecord = useCallback(
    (recordId: string) => {
      if (!consultationId) return;
      setSaved({ consultationId, recordId });
    },
    [consultationId],
  );

  return { soapRecordId: recordIdFor, rememberSavedRecord };
}
