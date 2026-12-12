'use client';

import Link from 'next/link';
import { formatCommunityDateTime } from '@/domain/community/community-format';
import { minSlotDateTimeLocal } from '@/domain/community/doctor-appointments';
import type { DoctorDashboardState } from './use-doctor-dashboard';

export function DoctorSchedulePanel({ dash }: { dash: DoctorDashboardState }) {
  const { addSlot, start, setStart, busy, slots, closeSlot } = dash;

  return (
    <aside className="space-y-6">
      <section className="rounded-[28px] bg-white p-6">
        <h2 className="text-lg font-bold text-navy-900">Tambah jadwal</h2>
        <p className="mt-2 text-sm text-text-muted">
          Setiap slot berdurasi 20 menit (minimal 30 menit dari sekarang).
        </p>
        <form onSubmit={addSlot} className="mt-4 space-y-3">
          <label className="block text-sm font-semibold text-navy-900">
            Tanggal dan waktu
            <input
              type="datetime-local"
              required
              min={minSlotDateTimeLocal()}
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="mt-2 w-full rounded-xl border border-sky-200 p-3"
            />
          </label>
          <button
            disabled={busy}
            className="w-full rounded-full bg-navy-900 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            Simpan jadwal
          </button>
        </form>
        <div className="mt-5 space-y-2">
          {slots.map((slot) => (
            <div
              key={slot.id}
              className="flex items-center justify-between gap-2 rounded-xl bg-sky-50 p-3 text-sm text-navy-800"
            >
              <span>{formatCommunityDateTime(slot.starts_at)}</span>
              <button
                type="button"
                onClick={() => void closeSlot(slot.id)}
                className="font-bold text-rose-700"
              >
                Tutup
              </button>
            </div>
          ))}
        </div>
      </section>

      <Link
        href="/komunitas"
        className="block rounded-[28px] bg-teal-50 p-6 text-sm font-bold text-teal-800"
      >
        Lihat komunitas dan diskusi →
      </Link>
    </aside>
  );
}
