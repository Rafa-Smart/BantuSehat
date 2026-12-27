'use client';

import Link from 'next/link';
import type { CommunityMember } from '@/domain/entities/community';
import { DoctorAvailability } from './doctor-availability';

export const SCHEDULE_ANCHOR = 'jadwal-konsultasi';
export const CHAT_LOCKED_NOTE = 'Chat dengan dokter dibuka setelah janji konsultasi disetujui.';

/** Bagian "Jadwal tersedia" pada profil dokter; tamu diarahkan masuk dulu. */
export function DoctorScheduleSection({ doctor, signedIn }: { doctor: CommunityMember; signedIn: boolean }) {
  const loginHref = `/masuk?redirect=${encodeURIComponent(`/komunitas/anggota/${doctor.user_id}`)}`;
  return (
    <section id={SCHEDULE_ANCHOR} className="mt-8 rounded-[28px] border border-sky-100 bg-white p-5 text-center shadow-sm sm:p-6">
      <h2 className="text-lg font-bold text-navy-900">Jadwal tersedia</h2>
      <p className="mx-auto mb-4 mt-1 max-w-[48ch] text-xs text-slate-500">
        Pilih tanggal dan jam, lalu kirim permintaan. Dokter meninjau dulu; setelah disetujui Anda bisa masuk ruang video dan chat.
      </p>
      {signedIn ? (
        <div className="text-left">
          <DoctorAvailability key={doctor.user_id} doctor={doctor} />
        </div>
      ) : (
        <Link href={loginHref} className="inline-block rounded-full bg-navy-900 px-5 py-2.5 text-sm font-bold text-white">
          Masuk untuk menjadwalkan konsultasi
        </Link>
      )}
    </section>
  );
}
