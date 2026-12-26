'use client';
import { WorkspacePageHeader, workspaceHeaderAction } from '../workspace/workspace-page-header';
import { BusySkeleton, LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import Link from 'next/link';
import { DoctorHeroCard } from './doctor-hero-card';
import { DoctorAppointmentsPanel } from './doctor-appointments-panel';
import { DoctorApplicationPanels } from './doctor-application-panels';
import { DoctorNotesPanel } from './doctor-notes-panel';
import { DoctorProfileForm } from './doctor-profile-form';
import { DoctorSchedulePanel } from './doctor-schedule-panel';
import { DoctorSoapHistory } from './doctor-soap-history';
import { DoctorStats } from './doctor-stats';
import { useDoctorDashboard, type DoctorDashboardState } from './use-doctor-dashboard';

export type DoctorDashboardSection = 'overview' | 'requests' | 'schedule' | 'notes';

const SECTION_HEADER: Record<DoctorDashboardSection, { title: string; description: string }> = {
  overview: {
    title: 'Portal dokter',
    description: 'Ringkasan praktik, status verifikasi, dan profil Anda.',
  },
  requests: {
    title: 'Permintaan konsultasi',
    description: 'Tinjau permintaan pasien sebelum jadwal dimulai, lalu masuk ruang video saat sesi dibuka.',
  },
  notes: {
    title: 'Catatan pasien',
    description: 'Tulis catatan klinis per konsultasi, lalu pilih apakah dikirim ke pasien agar bisa dibaca dan disimpan.',
  },
  schedule: {
    title: 'Kalender jadwal',
    description: 'Atur slot video call dan tatap muka. Klik tanggal di kalender untuk menambah atau menutup jadwal.',
  },
};

/** Dashboard dokter dipecah per menu sidebar: ringkasan, permintaan, dan kalender. */
export function DoctorDashboard({ section = 'overview' }: { section?: DoctorDashboardSection }) {
  const dash = useDoctorDashboard();
  const { me, loading, refreshing, message } = dash;
  const header = SECTION_HEADER[section];

  return (
    <div className="w-full space-y-6">
      <WorkspacePageHeader
        title={header.title}
        description={header.description}
        actions={me?.role === 'doctor' && section !== 'overview' ? (
          <button type="button" disabled={loading || refreshing} aria-busy={refreshing || undefined} onClick={() => void dash.reload()} className={workspaceHeaderAction}>
            {refreshing ? <><BusySkeleton /> Memperbarui</> : 'Muat ulang'}
          </button>
        ) : null}
      />

      {message && (
        <p role="status" className="rounded-2xl border border-sky-100 bg-white p-4 text-sm text-navy-900">
          {message}
        </p>
      )}

      {loading ? (
        <LoadingSkeleton variant="page" label="Memuat dashboard dokter" />
      ) : !me ? (
        <p className="rounded-2xl bg-white p-6 text-text-body">
          Masuk untuk membuka dashboard dokter.{' '}
          <Link href="/masuk?redirect=%2Fapp%2Fdokter" className="font-bold text-sky-700 underline">
            Masuk
          </Link>
        </p>
      ) : section === 'overview' ? (
        <OverviewSection dash={dash} />
      ) : me.role !== 'doctor' ? (
        <DoctorOnlyNotice />
      ) : section === 'requests' ? (
        <DoctorAppointmentsPanel dash={dash} />
      ) : section === 'notes' ? (
        <DoctorNotesPanel dash={dash} />
      ) : (
        <DoctorSchedulePanel dash={dash} />
      )}
    </div>
  );
}

function OverviewSection({ dash }: { dash: DoctorDashboardState }) {
  const { me } = dash;
  if (!me) return null;
  const isDoctor = me.role === 'doctor';
  return (
    <>
      <DoctorHeroCard name={me.display_name} specialty={me.specialty} verified={isDoctor} />
      {(isDoctor || (me.role === 'doctor_applicant' && me.doctor_status === 'pending')) && <DoctorSoapHistory role={me.role} />}
      <DoctorApplicationPanels dash={dash} />

      {isDoctor && (
        <>
          <DoctorStats dash={dash} />
          <nav aria-label="Pintasan dokter" className="grid gap-4 sm:grid-cols-2">
            <Link href="/app/dokter/permintaan" className="rounded-2xl border border-sky-100 bg-white p-4 text-sm font-bold text-navy-900 transition-shadow hover:bg-sky-50 hover:shadow-md sm:p-5">
              Permintaan konsultasi →
              <span className="mt-1 block text-xs font-normal text-text-muted">Setujui atau tolak permintaan pasien.</span>
            </Link>
            <Link href="/app/dokter/jadwal" className="rounded-2xl border border-sky-100 bg-white p-4 text-sm font-bold text-navy-900 transition-shadow hover:bg-sky-50 hover:shadow-md sm:p-5">
              Kalender jadwal →
              <span className="mt-1 block text-xs font-normal text-text-muted">Tambah atau tutup slot video call dan tatap muka.</span>
            </Link>
          </nav>
        </>
      )}

      <DoctorProfileForm dash={dash} />
    </>
  );
}

function DoctorOnlyNotice() {
  return (
    <p className="rounded-2xl bg-white p-6 text-text-body">
      Menu ini tersedia setelah akun dokter Anda terverifikasi. Cek status di{' '}
      <Link href="/app/dokter" className="font-bold text-sky-700 underline">Portal dokter</Link>.
    </p>
  );
}
