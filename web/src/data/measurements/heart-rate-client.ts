import { CSRF_HEADER } from '@/core/security/csrf';

export interface HeartRateRecord {
  id: string;
  source_type: 'camera_ppg' | 'manual';
  measured_at: string;
  quality_status: string;
  result: { bpm: number };
}

export async function loadHeartRateRecords(): Promise<HeartRateRecord[]> {
  const response = await fetch('/api/healty/measurements?instrument_id=heart_rate_ppg&limit=25', {
    headers: { Accept: 'application/json' }, cache: 'no-store',
  });
  if (!response.ok) throw new Error('Riwayat BPM belum dapat dimuat. Silakan masuk dan coba lagi.');
  const body = (await response.json()) as { records?: HeartRateRecord[] };
  return Array.isArray(body.records) ? body.records : [];
}

export async function saveManualHeartRate(bpm: number): Promise<void> {
  const response = await fetch('/api/healty/measurements', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify({
      id: crypto.randomUUID(), instrument_id: 'heart_rate_ppg', source_type: 'manual',
      measured_at: new Date().toISOString(), protocol_version: 'manual-entry-1',
      algorithm_version: 'none', quality_status: 'manual', result: { bpm },
      metadata: { platform: 'web' },
    }),
  });
  if (!response.ok) throw new Error('Nilai tidak tersimpan. Pastikan Anda masuk dan coba lagi.');
}

export async function deleteHeartRateRecord(id: string): Promise<void> {
  const response = await fetch(`/api/healty/measurements/${encodeURIComponent(id)}`, {
    method: 'DELETE', headers: { [CSRF_HEADER]: '1' },
  });
  if (!response.ok) throw new Error('Catatan belum dapat dihapus.');
}
