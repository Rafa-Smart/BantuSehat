'use client';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import Link from 'next/link';
import { DoctorAppointmentsPanel } from './doctor-appointments-panel';
import { DoctorApplicationPanels } from './doctor-application-panels';
import { DoctorProfileForm } from './doctor-profile-form';
import { DoctorSchedulePanel } from './doctor-schedule-panel';
import { DoctorSoapHistory } from './doctor-soap-history';
import { DoctorStats } from './doctor-stats';
import { useDoctorDashboard } from './use-doctor-dashboard';

export function DoctorDashboard() {
  const dash = useDoctorDashboard();
  const { me, loading, message } = dash;

  return (
    <div className="mx-auto max-w-6xl space-y-7 pb-16">
      <div className="rounded-[32px] bg-navy-900 p-7 text-white sm:p-10">
        <p className="text-sm font-semibold text-sky-200">Ruang profesional</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Dashboard dokter</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-sky-100">
          Kelola verifikasi, jadwal 20 menit, permintaan konsultasi, dan panggilan video di satu tempat.
        </p>
      </div>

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
      ) : (
        <>
          {(me.role === 'doctor' || (me.role === 'doctor_applicant' && me.doctor_status === 'pending')) && <DoctorSoapHistory role={me.role} />}
          <DoctorApplicationPanels dash={dash} />

          {me.role === 'doctor' && (
            <>
              <DoctorStats dash={dash} />

              <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
                <DoctorAppointmentsPanel dash={dash} />
                <DoctorSchedulePanel dash={dash} />
              </div>
            </>
          )}

          <DoctorProfileForm dash={dash} />
        </>
      )}
    </div>
  );
}
