import { accountScopedKey } from '@/data/storage/account-scope';
import type { SoapHistorySummary } from '@/domain/entities/soap';

export async function loadSoapHistoryRecords(): Promise<unknown[]> {
  const response = await fetch('/api/healty/soap/history', { cache: 'no-store' });
  if (!response.ok) throw new Error('Riwayat SOAP belum dapat dimuat.');
  const payload = (await response.json()) as { records?: unknown };
  if (!Array.isArray(payload.records)) throw new Error('Format riwayat SOAP tidak valid.');
  return payload.records;
}

export async function loadSoapHistorySummaries(): Promise<SoapHistorySummary[]> {
  const rows = await loadSoapHistoryRecords();
  return rows.map((raw) => {
    const obj = (raw ?? {}) as Record<string, unknown>;
    return {
      recordId: String(obj.record_id ?? ''),
      recordNumber: String(obj.record_number ?? ''),
      createdAt: String(obj.created_at ?? ''),
      consultationId: typeof obj.consultation_id === 'string' ? obj.consultation_id : null,
      chiefComplaint: String(obj.chief_complaint ?? 'Keluhan pasien'),
      clinicalSummary: String(obj.clinical_summary ?? ''),
      version: typeof obj.version === 'number' ? obj.version : 1,
      entriesCount: typeof obj.entries_count === 'number' ? obj.entries_count : 0,
    };
  }).filter((item) => item.recordId.length > 0);
}

export async function loadSoapHistoryRecord(recordId: string): Promise<unknown> {
  const response = await fetch(`/api/healty/soap/history/${encodeURIComponent(recordId)}`, {
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('Dokumen SOAP ini belum dapat dibuka.');
  return response.json();
}

export function recordLastSoapDate(isoOrDisplayDate?: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(accountScopedKey('healty_last_soap_date'), isoOrDisplayDate || new Date().toISOString());
  } catch {
    // Abaikan jika localStorage diblokir.
  }
}
