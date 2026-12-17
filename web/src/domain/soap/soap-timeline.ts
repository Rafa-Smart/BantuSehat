import type { SoapHistorySummary } from '@/domain/entities/soap';

const SOURCE_LABELS: Readonly<Record<string, string>> = {
  consultation: 'Wawancara chat AI',
  screening: 'Wawancara skrining',
  measurement: 'Deteksi dini',
  lab: 'Scan lab',
  skin: 'Scan kulit',
  wound: 'Scan luka',
  manual_note: 'Catatan tambahan',
};

/** Nama sumber yang ramah untuk pasien, dipakai pada linimasa catatan. */
export function soapSourceLabel(sourceType: string): string {
  return SOURCE_LABELS[sourceType] ?? 'Data klinis lain';
}

/**
 * Satu catatan SOAP per hari: rekam yang dibuat pada tanggal lokal yang sama
 * dengan `now`. Mengembalikan undefined bila belum ada.
 */
export function findSameDayRecord(
  records: readonly SoapHistorySummary[],
  now: Date,
): SoapHistorySummary | undefined {
  const today = now.toDateString();
  return records.find((record) => new Date(record.createdAt).toDateString() === today);
}
