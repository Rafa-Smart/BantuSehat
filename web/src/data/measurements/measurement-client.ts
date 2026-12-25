import { CSRF_HEADER } from '@/core/security/csrf';

export interface MeasurementPayload {
  id?: string;
  instrument_id: string;
  source_type: string;
  measured_at: string;
  protocol_version: string;
  algorithm_version: string;
  quality_status: 'good' | 'fair' | 'manual' | 'indicative';
  result: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

export interface MeasurementRecordDto {
  id: string;
  user_id?: string;
  instrument_id: string;
  source_type: string;
  measured_at: string;
  protocol_version?: string;
  algorithm_version?: string;
  quality_status: string;
  result: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  /** Arti hasil berbahasa awam dari backend (sumber tunggal untuk web dan Android). */
  interpretation?: MeasurementInterpretation;
}

export interface MeasurementInterpretation {
  title: string;
  result: string;
  meaning: string;
  next_step: string;
  level: string;
}

export function createUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i += 1) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function saveMeasurementRecord(
  payload: MeasurementPayload,
): Promise<MeasurementRecordDto> {
  const response = await fetch('/api/healty/measurements', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      [CSRF_HEADER]: '1',
    },
    body: JSON.stringify({
      ...payload,
      id: payload.id ?? createUuidV4(),
    }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const detail =
      typeof body?.detail === 'string'
        ? body.detail
        : 'Hasil belum tersimpan. Pastikan Anda masuk dan koneksi tersedia.';
    throw new Error(detail);
  }
  return (await response.json()) as MeasurementRecordDto;
}

export async function listMeasurementRecords(
  instrumentId?: string,
  limit = 30,
): Promise<MeasurementRecordDto[]> {
  const query = new URLSearchParams({ limit: String(limit) });
  if (instrumentId) query.set('instrument_id', instrumentId);
  const response = await fetch(`/api/healty/measurements?${query.toString()}`);
  if (!response.ok) {
    throw new Error('Riwayat pengukuran belum dapat dimuat.');
  }
  const data = await response.json();
  return Array.isArray(data?.records) ? (data.records as MeasurementRecordDto[]) : [];
}

export async function deleteMeasurementRecord(recordId: string): Promise<boolean> {
  const response = await fetch(`/api/healty/measurements/${encodeURIComponent(recordId)}`, {
    method: 'DELETE',
    headers: { [CSRF_HEADER]: '1' },
  });
  return response.ok;
}
