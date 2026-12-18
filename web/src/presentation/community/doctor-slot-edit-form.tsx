'use client';

import { useState, type FormEvent } from 'react';
import {
  combineDayAndTime,
  formatClock,
  SLOT_DURATIONS,
  SLOT_KIND_LABELS,
  slotDurationMinutes,
  toDayKey,
} from '@/domain/community/schedule-calendar';
import type { SlotUpdatePayload } from '@/domain/community/slot-update';
import type { DoctorSlot, SlotKind } from '@/domain/entities/community';

const FIELD = 'mt-1.5 w-full rounded-xl border border-sky-200 bg-white p-2.5 text-sm font-normal';
const LABEL = 'block text-xs font-bold text-navy-900';

interface DoctorSlotEditFormProps {
  slot: DoctorSlot;
  busy: boolean;
  onSave: (payload: SlotUpdatePayload) => void | Promise<void>;
  onCancel: () => void;
}

/** Form ubah satu jadwal terbuka: jam mulai, durasi, jenis, dan lokasi. Tanggalnya tetap. */
export function DoctorSlotEditForm({ slot, busy, onSave, onCancel }: DoctorSlotEditFormProps) {
  const duration = slotDurationMinutes(slot);
  const [time, setTime] = useState(formatClock(slot.starts_at));
  const [durationMinutes, setDurationMinutes] = useState((SLOT_DURATIONS as readonly number[]).includes(duration) ? duration : 20);
  const [kind, setKind] = useState<SlotKind>(slot.kind ?? 'video');
  const [location, setLocation] = useState(slot.location ?? '');

  function submit(event: FormEvent) {
    event.preventDefault();
    const start = combineDayAndTime(toDayKey(new Date(slot.starts_at)), time);
    void onSave({
      starts_at: start.toISOString(),
      duration_minutes: durationMinutes,
      kind,
      location: kind === 'in_person' ? location.trim() : '',
    });
  }

  return (
    <form onSubmit={submit} aria-label="Ubah jadwal" className="mt-3 space-y-3 rounded-xl border border-sky-200 bg-white p-3">
      <div className="grid grid-cols-2 gap-2">
        <label className={LABEL}>
          Jam mulai
          <input type="time" required value={time} onChange={(event) => setTime(event.target.value)} className={FIELD} />
        </label>
        <label className={LABEL}>
          Durasi
          <select value={durationMinutes} onChange={(event) => setDurationMinutes(Number(event.target.value))} className={FIELD}>
            {SLOT_DURATIONS.map((minutes) => <option key={minutes} value={minutes}>{minutes} menit</option>)}
          </select>
        </label>
      </div>
      <label className={LABEL}>
        Jenis
        <select value={kind} onChange={(event) => setKind(event.target.value as SlotKind)} className={FIELD}>
          {Object.entries(SLOT_KIND_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {kind === 'in_person' && (
        <label className={LABEL}>
          Lokasi tatap muka
          <input required maxLength={160} value={location} onChange={(event) => setLocation(event.target.value)} className={FIELD} />
        </label>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-full px-4 py-2 text-xs font-bold text-text-muted hover:bg-sky-50">Batal</button>
        <button disabled={busy} className="rounded-full bg-navy-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">Simpan perubahan</button>
      </div>
    </form>
  );
}
