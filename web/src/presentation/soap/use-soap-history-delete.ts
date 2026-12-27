'use client';

interface Options {
  deleteRecord: (recordId: string) => Promise<boolean>;
  currentRecordId: string | undefined;
  /** Dipanggil bila catatan yang sedang terbuka ikut terhapus. */
  onDeletedCurrent: () => void;
  refreshHistory: () => Promise<unknown>;
}

/** Hapus permanen catatan SOAP dari riwayat, dengan konfirmasi dan penyegaran daftar. */
export function useSoapHistoryDelete({ deleteRecord, currentRecordId, onDeletedCurrent, refreshHistory }: Options) {
  return async function deleteFromHistory(recordId: string) {
    if (!window.confirm('Hapus catatan SOAP ini secara permanen? Tindakan ini tidak bisa dibatalkan.')) return;
    if (!(await deleteRecord(recordId))) return;
    if (currentRecordId === recordId) onDeletedCurrent();
    await refreshHistory();
  };
}
