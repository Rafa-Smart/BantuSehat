export async function loadSoapHistoryRecords(): Promise<unknown[]> {
  const response = await fetch('/api/healty/soap/history', { cache: 'no-store' });
  if (!response.ok) throw new Error('Riwayat SOAP belum dapat dimuat.');
  const payload = (await response.json()) as { records?: unknown };
  if (!Array.isArray(payload.records)) throw new Error('Format riwayat SOAP tidak valid.');
  return payload.records;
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
    window.localStorage.setItem('healty_last_soap_date', isoOrDisplayDate || new Date().toISOString());
  } catch {
    // Abaikan jika localStorage diblokir.
  }
}
