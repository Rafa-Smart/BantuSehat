'use client';

import Link from 'next/link';
import { useState } from 'react';
import { formatNextSlot } from '@/domain/community/schedule-calendar';
import { LoadingSkeleton } from '../components/loading-skeleton';
import { useDoctorFinder } from './use-doctor-finder';

/** Panel kanan halaman Konsultasi Saya: cari dokter dan langsung buka jadwalnya. */
export function PatientDoctorFinder() {
  const { results, total, loading, failed, query, setQuery } = useDoctorFinder();
  const [now] = useState(() => new Date());

  return (
    <aside aria-label="Cari dokter" className="rounded-[28px] border border-sky-100 bg-white p-5 xl:sticky xl:top-4">
      <h2 className="text-lg font-bold text-navy-900">Cari dokter</h2>
      <p className="mt-1 text-xs text-text-muted">Pilih dokter lalu ambil jadwal konsultasinya.</p>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Nama, username, atau spesialisasi…"
        aria-label="Cari nama, username, atau spesialisasi dokter"
        className="mt-3 min-h-11 w-full rounded-xl border border-sky-200 px-3 text-sm outline-none focus:border-sky-500"
      />
      <div className="mt-3 max-h-[60vh] space-y-1 overflow-y-auto">
        {loading && <LoadingSkeleton variant="list" count={3} label="Memuat dokter" />}
        {failed && <p role="status" className="text-sm text-text-muted">Daftar dokter belum bisa dimuat.</p>}
        {!loading && !failed && results.length === 0 && (
          <p className="text-sm text-text-muted">{total === 0 ? 'Belum ada dokter terverifikasi.' : 'Tidak ada dokter yang cocok.'}</p>
        )}
        {results.map((doctor) => (
          <Link
            key={doctor.user_id}
            href={`/komunitas/anggota/${doctor.user_id}`}
            className="flex items-center gap-3 rounded-2xl p-2 hover:bg-sky-50"
          >
            <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-teal-50 font-bold text-teal-800">
              {doctor.display_name[0]?.toUpperCase()}
            </span>
            <span className="min-w-0">
              <strong className="block truncate text-sm text-navy-900">{doctor.display_name}</strong>
              {doctor.username && <small className="block text-text-muted">@{doctor.username}</small>}
              <small className="block text-text-muted">{doctor.specialty || 'Dokter terverifikasi'}</small>
              <small className={`block font-semibold ${doctor.next_slot_at ? 'text-teal-700' : 'text-slate-400'}`}>
                {doctor.next_slot_at ? `Terdekat: ${formatNextSlot(doctor.next_slot_at, now)}` : 'Belum ada jadwal'}
              </small>
            </span>
          </Link>
        ))}
      </div>
    </aside>
  );
}
