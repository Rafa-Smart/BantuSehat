'use client';

import { useState } from 'react';
import type { PatientAdherenceLog, PatientReminder } from '@/domain/entities/reminder';
import { computeAdherenceAnalytics, type AdherenceAnalytics as Analytics } from '@/domain/services/adherence-analytics';

const RANGES = [7, 30] as const;
type Range = (typeof RANGES)[number];

interface AdherenceAnalyticsProps {
  reminders: PatientReminder[];
  adherenceLogs: PatientAdherenceLog[];
}

/** Statistik kepatuhan berbasis dosis terjadwal; isi setara `AdherenceAnalyticsCard` Flutter. */
export function AdherenceAnalytics({ reminders, adherenceLogs }: AdherenceAnalyticsProps) {
  const [range, setRange] = useState<Range>(7);
  const analytics = computeAdherenceAnalytics({ reminders, logs: adherenceLogs, daysRange: range });
  return (
    <div className="space-y-6">
      <AdherenceSummary analytics={analytics} range={range} onRangeChange={setRange} />
      <AdherenceDailyTrend analytics={analytics} range={range} />
      <RecentAdherenceLogs logs={adherenceLogs} />
    </div>
  );
}

function AdherenceSummary({ analytics, range, onRangeChange }: { analytics: Analytics; range: Range; onRangeChange: (r: Range) => void }) {
  const hasData = analytics.totalScheduled > 0;
  return (
    <section className="p-5 rounded-2xl bg-surface-pure border border-sky-200 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-navy-900">Statistik Kepatuhan</h2>
          <p className="text-xs text-text-muted">Kepatuhan minum obat &amp; rawat luka</p>
        </div>
        <div role="group" aria-label="Rentang statistik" className="flex gap-1 rounded-xl bg-sky-50 p-1">
          {RANGES.map((r) => (
            <button key={r} type="button" aria-pressed={range === r} onClick={() => onRangeChange(r)}
              className={`rounded-lg px-3 py-1 text-xs font-bold ${range === r ? 'bg-navy-800 text-white' : 'text-navy-800'}`}>
              {r} Hari
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
        <p className="text-4xl font-extrabold text-navy-900">{hasData ? `${analytics.adherenceRate.toFixed(0)}%` : '—'}</p>
        <p className="text-sm font-bold text-sky-700">{hasData ? analytics.gradeLabel : 'Belum ada data'}</p>
        <p className="text-sm font-semibold text-emerald-700">{analytics.streakDays} hari beruntun</p>
      </div>
      <dl className="grid grid-cols-3 gap-3 text-center">
        <Stat label="Total Terjadwal" value={analytics.totalScheduled} />
        <Stat label="Ditandai dilakukan" value={analytics.totalTaken} />
        <Stat label="Dilewati" value={analytics.totalSkipped} />
      </dl>
      <p className="text-[11px] text-text-muted">
        Persentase dihitung dari jadwal yang sudah jatuh tempo dan status yang Anda catat sendiri.
      </p>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-slate-200 p-3">
      <dt className="text-[11px] text-text-muted">{label}</dt>
      <dd className="text-xl font-extrabold text-navy-900">{value}</dd>
    </div>
  );
}

function AdherenceDailyTrend({ analytics, range }: { analytics: Analytics; range: Range }) {
  if (analytics.totalScheduled === 0) {
    return <p className="text-xs text-text-muted">Belum ada jadwal dalam {range} hari terakhir.</p>;
  }
  return (
    <section className="p-5 rounded-2xl bg-surface-pure border border-sky-200 shadow-xs">
      <h3 className="text-sm font-bold text-navy-900">Tren harian</h3>
      <ol className="mt-3 flex items-end gap-1.5 overflow-x-auto pb-1" aria-label="Tren kepatuhan harian">
        {analytics.dailyPoints.map((p) => {
          const rate = p.totalScheduled > 0 ? Math.round((p.totalTaken / p.totalScheduled) * 100) : null;
          const tone = rate === null ? 'bg-slate-200' : rate >= 80 ? 'bg-emerald-500' : rate >= 40 ? 'bg-amber-500' : 'bg-rose-500';
          const date = new Date(`${p.date}T00:00:00`);
          return (
            <li key={p.date} className="flex min-w-8 flex-col items-center gap-1"
              aria-label={rate === null ? `${p.date}: tidak ada jadwal yang jatuh tempo` : `${p.date}: ${p.totalTaken} dari ${p.totalScheduled} jadwal dilakukan, ${rate} persen`}>
              <span className="text-[10px] text-text-muted">{rate === null ? '' : `${rate}%`}</span>
              <span className={`w-6 rounded-md ${tone}`} style={{ height: `${Math.max(6, (rate ?? 0) * 0.8)}px` }} />
              <span className="text-[10px] text-text-muted">{p.dayLabel} {date.getDate()}/{date.getMonth() + 1}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 flex gap-3 text-[10px] text-text-muted"><span>≥80%</span><span>40–79%</span><span>&lt;40%</span><span>Tanpa jadwal</span></p>
    </section>
  );
}

function RecentAdherenceLogs({ logs }: { logs: PatientAdherenceLog[] }) {
  return (
    <section className="p-5 bg-surface-pure border border-sky-200 rounded-2xl shadow-xs space-y-3">
      <h2 className="text-sm font-bold text-navy-900">Riwayat Kepatuhan Terbaru</h2>
      {logs.length > 0 ? (
        <ul className="divide-y divide-slate-100 text-xs">
          {logs.slice(0, 10).map((log) => (
            <li key={log.id} className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <p className="font-bold text-navy-900">{log.reminderTitle}</p>
                <p className="text-[11px] text-text-muted">{log.status === 'taken' ? 'Ditandai dilakukan' : 'Dilewati'}</p>
              </div>
              <time className="text-[11px] text-text-muted">{log.actionDateIso} {log.actionTime}</time>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-text-muted">Pilih &quot;Sudah Dilakukan&quot; atau &quot;Lewati&quot; pada jadwal untuk mulai mencatat riwayat kepatuhan.</p>
      )}
    </section>
  );
}
