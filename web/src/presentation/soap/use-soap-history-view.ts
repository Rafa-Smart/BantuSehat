'use client';

import { useState } from 'react';

interface HistoryItemRef {
  record_id: string;
}

interface Options {
  soapHistory: readonly HistoryItemRef[];
  openSavedSoapRecord: (recordId: string) => Promise<unknown>;
  onShowLatestTab: () => void;
}

/** Status "catatan lama dibuka dari riwayat" + aksi buka / kembali ke terbaru. */
export function useSoapHistoryView({ soapHistory, openSavedSoapRecord, onShowLatestTab }: Options) {
  const [fromHistory, setFromHistory] = useState(false);

  async function selectFromHistory(recordId: string) {
    await openSavedSoapRecord(recordId);
    onShowLatestTab();
    setFromHistory(recordId !== soapHistory[0]?.record_id);
  }

  function backToLatest() {
    const latestId = soapHistory[0]?.record_id;
    setFromHistory(false);
    if (latestId) void openSavedSoapRecord(latestId);
  }

  return { fromHistory, clearFromHistory: () => setFromHistory(false), selectFromHistory, backToLatest };
}
