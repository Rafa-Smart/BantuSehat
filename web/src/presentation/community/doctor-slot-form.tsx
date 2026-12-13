'use client';

import { SLOT_DURATIONS, SLOT_KIND_LABELS, WEEKDAY_LABELS } from '@/domain/community/schedule-calendar';
import type { SlotKind } from '@/domain/entities/community';
import type { SlotFormState } from './use-slot-form';

const FIELD = 'mt-1.5 w-full rounded-xl border border-sky-200 p-2.5 text-sm font-normal';
const LABEL = 'block text-xs font-bold text-navy-900';

export function DoctorSlotForm({ form, busy, onSubmit }: {
  form: SlotFormState;
  busy: boolean;
  onSubmit: (event: React.FormEvent) => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-3 border-t border-sky-100 pt-4">
      <h3 className="text-sm font-bold text-navy-900">Tambah jadwal</h3>
      <div className="grid grid-cols-2 gap-2">
        <label className={LABEL}>
          Jenis
          <select value={form.kind} onChange={(e) => form.setKind(e.target.value as SlotKind)} className={FIELD}>
            {Object.entries(SLOT_KIND_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className={LABEL}>
          Durasi
          <select value={form.durationMinutes} onChange={(e) => form.setDurationMinutes(Number(e.target.value))} className={FIELD}>
            {SLOT_DURATIONS.map((m) => <option key={m} value={m}>{m} menit</option>)}
          </select>
        </label>
      </div>
      {form.kind === 'in_person' && (
        <label className={LABEL}>
          Lokasi tatap muka
          <input required maxLength={160} value={form.location} onChange={(e) => form.setLocation(e.target.value)} placeholder="Contoh: Klinik Sehat, Jl. Mawar 5" className={FIELD} />
        </label>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className={LABEL}>
          Mulai tanggal
          <input type="date" required min={today} value={form.fromDay} onChange={(e) => form.setFromDay(e.target.value)} className={FIELD} />
        </label>
        <label className={LABEL}>
          Sampai (opsional)
          <input type="date" min={form.fromDay || today} value={form.toDay} onChange={(e) => form.setToDay(e.target.value)} className={FIELD} />
        </label>
      </div>
      <div role="group" aria-label="Hari" className="flex flex-wrap gap-1">
        {WEEKDAY_LABELS.map((label, day) => (
          <button key={label} type="button" aria-pressed={form.weekdays.includes(day)} onClick={() => form.toggleWeekday(day)}
            className={`rounded-full px-2.5 py-1 text-xs font-bold ${form.weekdays.includes(day) ? 'bg-navy-900 text-white' : 'bg-sky-50 text-navy-800'}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className={LABEL}>
          Jam mulai
          <input type="time" required value={form.startTime} onChange={(e) => form.setStartTime(e.target.value)} className={FIELD} />
        </label>
        <label className={LABEL}>
          Jam selesai
          <input type="time" required value={form.endTime} onChange={(e) => form.setEndTime(e.target.value)} className={FIELD} />
        </label>
      </div>
      <p className="text-xs text-text-muted">
        {form.starts.length > 0 ? `${form.starts.length} jadwal akan dibuat.` : 'Pilih tanggal dan jam untuk melihat jumlah jadwal.'}
      </p>
      <button disabled={busy || form.starts.length === 0} className="w-full rounded-full bg-navy-900 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">
        Simpan jadwal
      </button>
    </form>
  );
}
