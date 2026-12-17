'use client';

import Link from 'next/link';
import { useState } from 'react';
import { formatNextSlot } from '@/domain/community/schedule-calendar';
import { LoadingSkeleton } from '../components/loading-skeleton';
import type { CommunityScreenState } from './use-community-screen';

export function CommunityDoctorDirectory({ screen }: { screen: CommunityScreenState }) {
  const { me, doctors, directoryLoading, directoryError, loadDirectory } = screen.feed;
  const { openDoctor, followDoctor } = screen.rail;
  const [now] = useState(() => new Date());

  return (
      <div className="rounded-[28px] border border-sky-100 bg-white p-5">
        <h2 className="mb-4 text-lg font-bold text-navy-900">Direktori dokter</h2>
        {directoryLoading && doctors.length === 0 && <LoadingSkeleton variant="list" count={2} label="Memuat direktori dokter" />}
        {directoryError && (
          <p role="status" className="text-sm text-text-muted">
            Direktori dokter belum bisa dimuat.{' '}
            <button type="button" onClick={() => void loadDirectory()} className="font-semibold underline">Coba lagi</button>
          </p>
        )}
        {!directoryLoading && !directoryError && doctors.length === 0 && (
          <p className="text-sm text-text-muted">
            Belum ada dokter terverifikasi. Direktori akan tampil setelah admin menyetujui pengajuan.
          </p>
        )}
        {doctors.map((doctor) => (
          <div key={doctor.user_id} className="flex items-center gap-1 rounded-2xl p-2 hover:bg-sky-50">
            <button
              type="button"
              onClick={() => void openDoctor(doctor)}
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-50 font-bold text-teal-800">
                {doctor.display_name[0]?.toUpperCase()}
              </span>
              <span className="min-w-0">
                <strong className="block truncate text-sm text-navy-900">{doctor.display_name}</strong>
                <small className="block text-text-muted">{doctor.specialty || 'Dokter terverifikasi'}</small>
                <small className={`block font-semibold ${doctor.next_slot_at ? 'text-teal-700' : 'text-slate-400'}`}>
                  {doctor.next_slot_at ? `Terdekat: ${formatNextSlot(doctor.next_slot_at, now)}` : 'Belum ada jadwal'}
                </small>
              </span>
            </button>
            <Link href={`/komunitas/anggota/${doctor.user_id}`} aria-label={`Profil ${doctor.display_name}`} className="rounded-full px-2 py-1 text-xs font-bold text-sky-700 hover:bg-sky-50">Profil</Link>
            {me && me.user_id !== doctor.user_id && (
              <button
                type="button"
                onClick={() => void followDoctor(doctor)}
                className="rounded-full border border-sky-200 px-3 py-1.5 text-xs font-bold text-sky-700"
              >
                {doctor.viewer_is_following ? 'Diikuti' : 'Ikuti'}
              </button>
            )}
          </div>
        ))}
      </div>
  );
}
