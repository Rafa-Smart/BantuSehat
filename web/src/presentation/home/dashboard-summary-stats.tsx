import Link from 'next/link';
import type { ReactNode } from 'react';
import { CalendarClockIcon, ClipboardCheckIcon, HeartIcon, PillIcon } from '../components/icons';
import { LoadingSkeleton } from '../components/loading-skeleton';
import './dashboard-summary-stats.css';

export interface DashboardSummaryStatsProps {
  condition: string;
  activeRemindersCount: number;
  nextVisit: string;
  lastScreening: string;
  loading: { condition: boolean; reminders: boolean; nextVisit: boolean; screening: boolean };
}

interface StatProps {
  href: string;
  tone: 'rose' | 'teal' | 'blue' | 'amber';
  icon: ReactNode;
  label: string;
  loadingLabel: string;
  loading: boolean;
  value: string;
}

function Stat({ href, tone, icon, label, loadingLabel, loading, value }: StatProps) {
  return (
    <Link href={href} className={`hc-sum hc-sum--${tone}`}>
      <span className="hc-sum-icon">{icon}</span>
      <span className="hc-sum-text">
        <span className="hc-sum-label">{label}</span>
        <b className="hc-sum-value">{loading ? <LoadingSkeleton variant="inline" label={loadingLabel} /> : value}</b>
      </span>
    </Link>
  );
}

/** Empat ringkasan kondisi pasien; isi dan urutannya sama dengan beranda Android. */
export function DashboardSummaryStats({ condition, activeRemindersCount, nextVisit, lastScreening, loading }: DashboardSummaryStatsProps) {
  return (
    <div className="hc-stats">
      <Stat href="/app/catatan" tone="rose" icon={<HeartIcon size={26} />} label="Kondisi Umum"
        loadingLabel="Memuat kondisi umum" loading={loading.condition} value={condition} />
      <Stat href="/app/pengingat" tone="teal" icon={<PillIcon size={26} />} label="Pengingat aktif"
        loadingLabel="Memuat pengingat aktif" loading={loading.reminders} value={`${activeRemindersCount} jadwal`} />
      <Stat href="/app/konsultasi" tone="blue" icon={<CalendarClockIcon size={26} />} label="Jadwal Berikutnya"
        loadingLabel="Memuat jadwal berikutnya" loading={loading.nextVisit} value={nextVisit} />
      <Stat href="/app/skrining" tone="amber" icon={<ClipboardCheckIcon size={26} />} label="Skrining Terakhir"
        loadingLabel="Memuat skrining terakhir" loading={loading.screening} value={lastScreening} />
    </div>
  );
}
