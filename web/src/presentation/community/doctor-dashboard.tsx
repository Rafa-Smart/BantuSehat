'use client';
import { WorkspacePageHeader, workspaceHeaderAction } from '../workspace/workspace-page-header';
import { BusySkeleton, LoadingSkeleton } from '@/presentation/components/loading-skeleton';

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
  const { me, loading, refreshing, message } = dash;

  return (
    <div className="w-full space-y-6">
      <WorkspacePageHeader
        title="Dashboard dokter"
        description="Kelola verifikasi, jadwal, permintaan konsultasi, dan panggilan video."
        actions={me?.role === 'doctor' ? (
          <button type="button" disabled={loading || refreshing} aria-busy={refreshing || undefined} onClick={() => void dash.reload()} className={workspaceHeaderAction}>
            {refreshing ? <><BusySkeleton /> Memperbarui janji</> : 'Muat ulang janji'}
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
      ) : (
        <>
          {(me.role === 'doctor' || (me.role === 'doctor_applicant' && me.doctor_status === 'pending')) && <DoctorSoapHistory role={me.role} />}
          <DoctorApplicationPanels dash={dash} />

          {me.role === 'doctor' && (
            <>
              <DoctorStats dash={dash} />

              <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]">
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
