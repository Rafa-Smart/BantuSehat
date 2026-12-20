import Link from 'next/link';
import Image from 'next/image';
import type { ReactNode } from 'react';
import type { Appointment } from '@/composition/community';
import type { SoapRecord } from '@/domain/entities/soap';
import type { DashboardSummary } from '@/domain/entities/home-dashboard';
import { LoadingSkeleton } from '../components/loading-skeleton';
import { asset, chevron, displayDate } from './patient-dashboard-shared';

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
      <div className="hc-stats">
        <Link href="/app/catatan" className="hc-stat">
          <span>♡</span>
          <div>
            Kondisi Umum
            <b>
              {loadingSoap ? <LoadingSkeleton variant="inline" label="Memuat kondisi umum" /> : soapRecord?.assessment.clinicalImpression || 'Belum dinilai'}
            </b>
          </div>
        </Link>
        <Link href="/app/pengingat" className="hc-stat">
          <span>◇</span>
          <div>
            Pengingat aktif<b>{loadingSummary ? <LoadingSkeleton variant="inline" label="Memuat pengingat aktif" /> : `${summary.activeRemindersCount} jadwal · atur di Pengingat`}</b>
          </div>
        </Link>
        <Link href="/app/konsultasi" className="hc-stat">
          <span>▦</span>
          <div>
            Jadwal Berikutnya
            <b>
              {loadingSummary || loadingAppointments
                ? <LoadingSkeleton variant="inline" label="Memuat jadwal berikutnya" />
                : nextVisit?.doctor_slots
                ? displayDate(nextVisit.doctor_slots.starts_at)
                : summary.nextReminder
                  ? displayDate(summary.nextReminder.scheduledDateTimeIso)
                  : "Belum ada"}
            </b>
          </div>
        </Link>
        <Link href="/app/skrining" className="hc-stat">
          <span>♧</span>
          <div>
            Skrining Terakhir<b>{loadingScreening ? <LoadingSkeleton variant="inline" label="Memuat skrining terakhir" /> : displayDate(lastScreening)}</b>
          </div>
        </Link>
      </div>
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
          {feature(
            "/app/detak-jantung",
            "12e6fa55",
            "Detak Jantung",
            "Catat BPM atau ukur di Android",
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
