'use client';

import Link from 'next/link';
import { countCompletedAppointments } from '@/domain/community/doctor-appointments';
import type { DoctorDashboardState } from './use-doctor-dashboard';

interface StatTileProps {
  label: string;
  value: number;
  accent: string;
  text: string;
  href?: string;
}

const TILE = 'block rounded-2xl border border-sky-100 border-l-4 bg-white p-4 sm:p-5';

function StatTile({ label, value, accent, text, href }: StatTileProps) {
  const body = (
    <>
      <p className={`text-xs font-bold uppercase tracking-wider ${text}`}>{label}</p>
      <p className={`mt-2 text-3xl font-extrabold ${text}`}>{value}</p>
    </>
  );
  return href ? (
    <Link href={href} className={`${TILE} ${accent} transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-sky-600`}>
      {body}
    </Link>
  ) : (
    <div className={`${TILE} ${accent}`}>{body}</div>
  );
}

/** Ringkasan angka praktik dokter; tiap kartu membuka halaman terkait. */
export function DoctorStats({ dash }: { dash: DoctorDashboardState }) {
  const { counts, slots, appointments } = dash;

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <StatTile label="Permintaan Menunggu" value={counts.requested} accent="border-l-sky-600" text="text-navy-900" href="/app/dokter/permintaan" />
      <StatTile label="Terkonfirmasi" value={counts.confirmed} accent="border-l-sky-600" text="text-navy-900" href="/app/dokter/permintaan" />
      <StatTile label="Slot Terbuka" value={slots.length} accent="border-l-sky-600" text="text-navy-900" href="/app/dokter/jadwal" />
      <StatTile label="Konsultasi Selesai" value={countCompletedAppointments(appointments)} accent="border-l-sky-600" text="text-navy-900" />
    </div>
  );
}
