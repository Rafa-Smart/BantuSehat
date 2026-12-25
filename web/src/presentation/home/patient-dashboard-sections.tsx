import Link from 'next/link';
import Image from 'next/image';
import type { ReactNode } from 'react';
import type { Appointment } from '@/composition/community';
import type { SoapRecord } from '@/domain/entities/soap';
import type { DashboardSummary } from '@/domain/entities/home-dashboard';
import { DashboardSummaryStats } from './dashboard-summary-stats';
import { asset, chevron, displayDate, visitLabel } from './patient-dashboard-shared';

interface DashboardOverviewProps {
  week: ReactNode;
  soapRecord: SoapRecord | null;
  summary: DashboardSummary;
  nextVisit?: Appointment;
  lastScreening: string | null;
  soapCard: ReactNode;
  loadingSummary: boolean;
  loadingAppointments: boolean;
  loadingSoap: boolean;
  loadingScreening: boolean;
  feature: (href: string, image: string, title: string, description: string) => ReactNode;
}

export function DashboardOverview({
  week, soapRecord, summary, nextVisit, lastScreening, soapCard, feature,
  loadingSummary, loadingAppointments, loadingSoap, loadingScreening,
}: DashboardOverviewProps) {
  return (
    <div className="hc-overview">
      {week}
      <h2 className="hc-summary-title">
        Ringkasan Kesehatan Anda
      </h2>
      <DashboardSummaryStats
        condition={soapRecord?.assessment.clinicalImpression || 'Belum dinilai'}
        activeRemindersCount={summary.activeRemindersCount}
        nextVisit={nextVisit?.doctor_slots ? visitLabel(nextVisit.doctor_slots.starts_at) : 'Belum ada'}
        lastScreening={displayDate(lastScreening)}
        loading={{
          condition: loadingSoap,
          reminders: loadingSummary,
          nextVisit: loadingAppointments,
          screening: loadingScreening,
        }}
      />
      <section className="hc-activity hc-card">
        <h2>Lanjutkan Aktivitas</h2>
        <Link href="/app/tes-penglihatan">
          <span>◉</span>
          <span>
            <b>Skrining Mata</b>
            <small>Cek ketajaman & warna penglihatan</small>
          </span>
          {chevron}
        </Link>
      </section>
      <section className="hc-doctor hc-card">
        <Image
          width={342}
          height={600}
          unoptimized
          src={asset("12e6fa55")}
          alt="Bino 3D berjas dokter"
          className="hc-doctor-mascot"
        />
        <div>
          <h2>Konsultasi dengan Dokter</h2>
          <p>
            Konsultasi online kapan saja,
            <br />
            di mana saja.
          </p>
          <Link href="/app/konsultasi">Mulai Konsultasi →</Link>
        </div>
      </section>
      {soapCard}
      <section className="hc-group hc-card">
        <header>
          <h2>Deteksi Dini</h2>
          <Link href="/app/deteksi-dini">Lihat lengkap →</Link>
        </header>
        <div>
          {feature(
            "/app/tes-penglihatan",
            "510eb3ce",
            "Tes Mata",
            "Ketajaman & buta warna",
          )}
          {feature(
            "/app/tes-pendengaran",
            "7a1adb45",
            "Tes Pendengaran",
            "Deteksi gangguan dengar",
          )}
        </div>
      </section>
      <section className="hc-group hc-card">
        <header>
          <h2>Wawancara AI</h2>
          <Link href="/app/skrining">Lihat lengkap →</Link>
        </header>
        <div>
          {feature(
            "/app/skrining?module=diabetes",
            "b17421e2",
            "Diabetes Melitus",
            "Gula darah & luka kaki",
          )}
          {feature(
            "/app/skrining?module=dengue",
            "e58271fe",
            "Demam Berdarah",
            "Fase kritis & tanda syok",
          )}
        </div>
      </section>
    </div>
  );
}
