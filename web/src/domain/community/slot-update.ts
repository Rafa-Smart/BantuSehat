import type { SlotKind } from '@/domain/entities/community';

/** Isi permintaan PATCH /doctor/slots/{id}: satu jadwal terbuka yang diubah. */
export interface SlotUpdatePayload {
  starts_at: string;
  duration_minutes: number;
  kind: SlotKind;
  location: string;
}
