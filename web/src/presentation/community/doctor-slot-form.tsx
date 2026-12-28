'use client';

import {
  formatDayHeading,
  SLOT_DURATIONS,
  SLOT_KIND_LABELS,
  WEEKDAY_LABELS,
} from '@/domain/community/schedule-calendar';
import type { SlotKind } from '@/domain/entities/community';
import type { SlotFormState } from './use-slot-form';

const pad = (n: number) => String(n).padStart(2, '0');
const clock = (date: Date) => `${pad(date.getHours())}.${pad(date.getMinutes())}`;
const PREVIEW_LIMIT = 4;

const FIELD = 'mt-1.5 w-full rounded-xl border border-sky-200 p-2.5 text-sm font-normal';
const LABEL = 'block text-xs font-bold text-navy-900';

interface DoctorSlotFormProps {
  form: SlotFormState;
  busy: boolean;
  onSubmit: (event: React.FormEvent) => void;
}

/** Form tambah jadwal untuk tanggal yang dipilih di kalender (`form.fromDay`). */
export function DoctorSlotForm({ form, busy, onSubmit }: DoctorSlotFormProps) {
  const count = form.starts.length;
  const stepMs = form.durationMinutes * 60_000;
  const firstDay = form.starts.length ? form.starts[0]!.toDateString() : '';
  const firstDaySessions = form.starts.filter((d) => d.toDateString() === firstDay);
  const dayCount = new Set(form.starts.map((d) => d.toDateString())).size;
  const shown = firstDaySessions.slice(0, PREVIEW_LIMIT).map((d) => `${clock(d)}–${clock(new Date(d.getTime() + stepMs))}`);
  const hidden = firstDaySessions.length - shown.length;
  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-3 border-t border-sky-100 pt-4">
      <h3 className="text-sm font-bold text-navy-900">Tambah jadwal — {formatDayHeading(form.fromDay)}</h3>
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
      <p className="rounded-xl bg-sky-50 p-3 text-xs leading-relaxed text-navy-800">
        Pasien memesan <b>satu sesi</b> konsultasi sepanjang durasi yang Anda pilih. Isi jam praktik Anda, lalu sistem
        membaginya otomatis jadi sesi berurutan. Contoh: 09.00–10.00 dengan durasi 20 menit menjadi 3 sesi.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <label className={LABEL}>
          Praktik mulai
          <input type="time" required value={form.startTime} onChange={(e) => form.setStartTime(e.target.value)} className={FIELD} />
        </label>
        <label className={LABEL}>
          Praktik selesai
          <input type="time" required value={form.endTime} onChange={(e) => form.setEndTime(e.target.value)} className={FIELD} />
        </label>
      </div>
      <label className="flex items-center gap-2 text-xs font-bold text-navy-900">
        <input type="checkbox" checked={form.repeat} onChange={(e) => form.toggleRepeat(e.target.checked)} />
        Ulangi tiap minggu di hari yang dipilih
      </label>
      {form.repeat && (
        <div className="space-y-2">
          <p className="text-xs text-text-muted">
            Jadwal yang sama dibuat lagi pada hari yang dipilih di bawah, setiap minggu, sampai tanggal berakhir.
          </p>
          <label className={LABEL}>
            Sampai tanggal
            <input type="date" required min={form.fromDay} value={form.repeatUntil} onChange={(e) => form.setRepeatUntil(e.target.value)} className={FIELD} />
          </label>
          <div role="group" aria-label="Hari" className="flex flex-wrap gap-1">
            {WEEKDAY_LABELS.map((label, day) => (
              <button key={label} type="button" aria-pressed={form.weekdays.includes(day)} onClick={() => form.toggleWeekday(day)}
                className={`rounded-full px-2.5 py-1 text-xs font-bold ${form.weekdays.includes(day) ? 'bg-navy-900 text-white' : 'bg-sky-50 text-navy-800'}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      <p className="text-xs text-text-muted">
        {count > 0
          ? `Akan dibuat ${count} sesi @ ${form.durationMinutes} menit${dayCount > 1 ? ` di ${dayCount} hari` : ''}.`
          : 'Atur jam praktik agar muat setidaknya satu sesi.'}
        {form.skipped > 0 && ` ${form.skipped} sesi dilewati karena sudah lewat atau kurang dari 5 menit lagi.`}
      </p>
      {count > 0 && (
        <p className="text-xs font-semibold text-navy-900">
          {dayCount > 1 ? 'Hari pertama: ' : 'Sesi: '}{shown.join(' · ')}{hidden > 0 && ` · +${hidden} sesi lagi`}
        </p>
      )}
      <button disabled={busy || count === 0} className="w-full rounded-full bg-navy-900 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">
        Simpan jadwal
      </button>
    </form>
  );
}
