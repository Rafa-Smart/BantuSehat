'use client';

import Link from 'next/link';
import { DoctorAvailability } from './doctor-availability';
import type { CommunityScreenState } from './use-community-screen';

export function CommunityBookingCard({ screen }: { screen: CommunityScreenState }) {
  const { selectedDoctor } = screen.rail;
  if (!selectedDoctor) return null;

  return (
    <div className="rounded-[28px] border border-sky-100 bg-white p-5">
      <h3 className="font-bold text-navy-900">Jadwal {selectedDoctor.display_name}</h3>
      <p className="mt-1 text-sm text-text-muted">{selectedDoctor.bio}</p>
      <Link href={`/komunitas/anggota/${selectedDoctor.user_id}`} className="mt-1 inline-block text-xs font-bold text-sky-700 hover:underline">
        Lihat profil dokter
      </Link>
      <div className="mt-4">
        <DoctorAvailability
          key={selectedDoctor.user_id}
          doctor={selectedDoctor}
          onBooked={() => void screen.feed.load()}
        />
      </div>
    </div>
  );
}
