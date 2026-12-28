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

function RateRing({ percent, active }: { percent: number; active: boolean }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const tone = !active ? 'stroke-slate-300' : percent >= 80 ? 'stroke-emerald-500' : percent >= 40 ? 'stroke-amber-500' : 'stroke-rose-500';
  return (
    <svg viewBox="0 0 100 100" className="h-28 w-28 shrink-0 -rotate-90" role="img" aria-label={active ? `Kepatuhan ${percent.toFixed(0)} persen` : 'Belum ada data kepatuhan'}>
      <circle cx="50" cy="50" r={radius} fill="none" strokeWidth="9" className="stroke-sky-100" />
      <circle cx="50" cy="50" r={radius} fill="none" strokeWidth="9" strokeLinecap="round" className={`${tone} transition-[stroke-dashoffset] duration-700`}
        strokeDasharray={circumference} strokeDashoffset={circumference * (1 - (active ? Math.min(100, percent) : 0) / 100)} />
    </svg>
  );
}

function AdherenceSummary({ analytics, range, onRangeChange }: { analytics: Analytics; range: Range; onRangeChange: (r: Range) => void }) {
  const hasData = analytics.totalScheduled > 0;
  return (
    <section className="space-y-5 rounded-3xl border border-sky-100 bg-gradient-to-br from-white via-sky-50/60 to-emerald-50/50 p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-navy-900">Statistik Kepatuhan</h2>
          <p className="text-xs text-text-muted">Kepatuhan minum obat &amp; rawat luka</p>
        </div>
        <div role="group" aria-label="Rentang statistik" className="flex gap-1 rounded-xl bg-white/80 p-1 ring-1 ring-sky-100">
          {RANGES.map((r) => (
            <button key={r} type="button" aria-pressed={range === r} onClick={() => onRangeChange(r)}
              className={`min-h-9 cursor-pointer rounded-lg px-3.5 text-xs font-bold transition-colors ${range === r ? 'bg-navy-800 text-white shadow-sm' : 'text-navy-800 hover:bg-sky-50'}`}>
              {r} Hari
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="relative">
          <RateRing percent={analytics.adherenceRate} active={hasData} />
          <p className="absolute inset-0 flex items-center justify-center text-2xl font-extrabold text-navy-900">{hasData ? `${analytics.adherenceRate.toFixed(0)}%` : '—'}</p>
        </div>
        <div className="space-y-1.5">
          <p className="text-lg font-extrabold text-navy-900">{hasData ? analytics.gradeLabel : 'Belum ada data'}</p>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">{analytics.streakDays} hari beruntun</p>
          <p className="max-w-xs text-[11px] leading-relaxed text-text-muted">Dihitung dari jadwal yang sudah jatuh tempo dan status yang Anda catat sendiri.</p>
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-3 text-center">
        <Stat label="Terjadwal" value={analytics.totalScheduled} tone="bg-sky-100 text-sky-900" />
        <Stat label="Dilakukan" value={analytics.totalTaken} tone="bg-emerald-100 text-emerald-900" />
        <Stat label="Dilewati" value={analytics.totalSkipped} tone="bg-rose-100 text-rose-900" />
      </dl>
    </section>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className={`rounded-2xl px-3 py-3 ${tone}`}>
      <dd className="text-2xl font-extrabold leading-none">{value}</dd>
      <dt className="mt-1 text-[11px] font-semibold opacity-80">{label}</dt>
    </div>
  );
}

function AdherenceDailyTrend({ analytics, range }: { analytics: Analytics; range: Range }) {
  if (analytics.totalScheduled === 0) {
    return <p className="text-xs text-text-muted">Belum ada jadwal dalam {range} hari terakhir.</p>;
  }
  return (
    <section className="rounded-3xl border border-sky-100 bg-white p-5 shadow-sm sm:p-6">
      <h3 className="text-sm font-extrabold text-navy-900">Tren harian</h3>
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
  const recent = logs.slice(0, 12);
  const days = [...new Set(recent.map((log) => log.actionDateIso))];
  return (
    <section className="space-y-4 rounded-3xl border border-sky-100 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-sm font-extrabold text-navy-900">Riwayat Kepatuhan Terbaru</h2>
      {recent.length > 0 ? days.map((day) => (
        <div key={day} className="space-y-2">
          <p className="text-[11px] font-bold text-text-muted">{formatDay(day)}</p>
          <ul className="space-y-2">
            {recent.filter((log) => log.actionDateIso === day).map((log) => {
              const taken = log.status === 'taken';
              return (
                <li key={log.id} className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 text-xs">
                  <span aria-hidden className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base font-extrabold ${taken ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>{taken ? '✓' : '–'}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-navy-900">{log.reminderTitle}</p>
                    <p className="text-[11px] text-text-muted">{taken ? 'Ditandai dilakukan' : 'Dilewati'}</p>
                  </div>
                  <time className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-navy-800 ring-1 ring-slate-200">{log.actionTime}</time>
                </li>
              );
            })}
          </ul>
        </div>
      )) : (
        <p className="rounded-2xl bg-sky-50 p-4 text-xs text-text-muted">Pilih &quot;Sudah Dilakukan&quot; atau &quot;Lewati&quot; pada jadwal untuk mulai mencatat riwayat kepatuhan.</p>
      )}
    </section>
  );
}

function formatDay(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  return Number.isNaN(date.getTime()) ? iso : new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }).format(date);
}
