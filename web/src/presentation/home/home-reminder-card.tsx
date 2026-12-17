'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getReminderSyncStatus, readAdherenceLogs, readPatientReminders, type ReminderSyncStatus } from '@/composition/reminders';
import { MarkDoseButton } from '../reminders/mark-dose-button';
import { todayDoseSlots } from '@/domain/entities/reminder';
import type { DashboardSummary } from '@/domain/entities/home-dashboard';
import { FrostedGlassCard } from '../components/frosted-glass-card';
import {
  AlarmIcon,
  CheckIcon,
  NorthEastIcon,
} from '../components/icons';
import { UiGlyph } from '../components/ui-glyph';

function AdherenceDotsRow({ streak }: { streak: DashboardSummary['streak'] }) {
  return (
    <div className="pt-2 border-t border-slate-100 space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5 font-bold text-navy-800">
          <span>Kepatuhan 7 Hari</span>
          <span className="text-[11px] font-extrabold px-1.5 py-0.5 rounded-md bg-sky-100 text-navy-800 border border-sky-200">{streak.totalScheduled > 0 ? `${streak.adherencePercentage}%` : '—'}</span>
        </div>
        <span className="text-[11px] font-bold text-text-body">{streak.currentStreakDays > 0 ? `${streak.currentStreakDays} hari berturut-turut` : 'Mulai kepatuhan hari ini'}</span>
      </div>
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center">
        {streak.last7Days.map((day, idx) => {
          const isTaken = day.status === 'taken';
          const isMissed = day.status === 'missed';
          const isPending = day.status === 'pending';
          return (
            <div key={idx} className="flex flex-col items-center gap-1">
              <span className="text-[10px] font-bold text-text-muted">{day.dayLabel}</span>
              <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${isTaken ? 'bg-sky-500 text-white shadow-xs' : isMissed ? 'bg-rose-100 text-rose-700 border border-rose-300' : isPending ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-slate-100 text-slate-600 border border-slate-200'}`} title={`${day.dateIso}: ${day.status}`}>
                {isTaken ? <CheckIcon size={14} /> : isMissed ? '✕' : isPending ? <UiGlyph name="time" size={14} /> : '—'}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface HomeReminderCardProps {
  summary: DashboardSummary;
  className?: string;
}

export function HomeReminderCard({
  summary,
  className = '',
}: HomeReminderCardProps) {
  const { nextReminder, activeRemindersCount, streak } = summary;
  const upcomingReminders = summary.upcomingReminders?.length
    ? summary.upcomingReminders
    : nextReminder ? [nextReminder] : [];
  const hasReminders = activeRemindersCount > 0;
  const [todaySlots, setTodaySlots] = useState<ReturnType<typeof todayDoseSlots>>([]);
  const [syncStatus, setSyncStatus] = useState<ReminderSyncStatus | null>(null);

  useEffect(() => {
    const refresh = () => {
      setTodaySlots(todayDoseSlots(readPatientReminders(), readAdherenceLogs()));
      setSyncStatus(getReminderSyncStatus());
    };
    refresh();
    window.addEventListener('healty:reminders-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('healty:reminders-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  return (
    <FrostedGlassCard
      radius={22}
      padding="p-4 sm:p-5"
      enableDoubleBezel
      className={`space-y-4 text-left ${className}`}
    >
      {/* Header: Icon, Titles, Status Badge */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-100 text-navy-800 flex items-center justify-center shrink-0 border border-sky-200/60 shadow-xs">
            <AlarmIcon size={20} />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-navy-800 tracking-tight leading-snug">
              Jadwal Perawatan &amp; Obat
            </h2>
            <p className="text-xs text-text-muted mt-0.5">Obat, perawatan, dan riwayat</p>
          </div>
        </div>

        <span
          className={`shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
            hasReminders
              ? 'bg-sky-100 text-navy-800 border-sky-300'
              : 'bg-slate-100 text-slate-600 border-slate-200'
          }`}
        >
          {hasReminders ? `${activeRemindersCount} Terjadwal` : 'Belum ada jadwal'}
        </span>
      </div>

      {syncStatus && (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold leading-relaxed text-amber-900">{syncStatus.message}</p>
      )}

      {/* Next Reminder Box or Empty State */}
      {nextReminder ? (
        <div className="p-3.5 rounded-xl bg-white/70 border border-slate-200/80 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold uppercase tracking-wider text-sky-700 text-[10px]">
              Pengingat Berikutnya
            </span>
            <span className="font-extrabold text-navy-800 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200">
              {nextReminder.scheduleTime}
            </span>
          </div>
          <div className="flex min-w-0 items-start justify-between gap-3">
            <p className="min-w-0 flex-1 truncate text-sm font-extrabold text-navy-800">{nextReminder.medicineName}</p>
            <span className="max-w-[45%] truncate text-right text-xs font-semibold text-text-muted">{nextReminder.dosage}</span>
          </div>
        </div>
      ) : (
        <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-200/60 text-xs text-text-muted leading-relaxed">
          Atur jadwal obat dan perawatan untuk menjaga kedisiplinan terapi Anda.
        </div>
      )}

      {upcomingReminders.length > 1 && (
        <div className="space-y-2" aria-label="Jadwal pengingat terdekat">
          <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">Jadwal terdekat lainnya</p>
          {upcomingReminders.slice(1).map((item, index) => (
            <div key={`${item.id}-${item.scheduledDateTimeIso}-${index}`} className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200/80 bg-white/60 px-3 py-2">
              <span className="shrink-0 rounded-md bg-sky-50 px-2 py-1 text-xs font-extrabold text-navy-800">{item.scheduleTime}</span>
              <span className="min-w-0 flex-1 truncate text-xs font-bold text-navy-800">{item.medicineName}</span>
              <span className="shrink-0 text-[10px] font-semibold text-text-muted">{item.type === 'wound_care' ? 'Rawat luka' : 'Obat'}</span>
            </div>
          ))}
        </div>
      )}

      {/* 7-Day Adherence Streak Visualizer */}
      {todaySlots.length > 0 && <div className="space-y-2 border-t border-slate-100 pt-3">
        <p className="text-xs font-bold text-navy-800">Hari ini · {todaySlots.filter((slot) => slot.status === 'taken').length}/{todaySlots.length} dikonfirmasi</p>
        {todaySlots.filter((slot) => slot.status !== 'taken').slice(0, 3).map((slot) => (
          <div key={`${slot.reminder.id}-${slot.time}`} className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <span className="min-w-0 truncate">{slot.time} · {slot.reminder.title} · {slot.status === 'overdue' ? 'Belum dikonfirmasi' : 'Menunggu'}</span>
            <MarkDoseButton reminder={slot.reminder} time={slot.time} />
          </div>
        ))}
      </div>}
      <AdherenceDotsRow streak={streak} />

      {/* Footer Navigation Link */}
      <div className="pt-1 flex items-center justify-end">
        <Link
          href="/app/pengingat"
          className="inline-flex items-center gap-1 text-xs font-bold text-sky-700 hover:text-navy-800 transition-colors group"
        >
          <span>Buka jadwal &amp; alarm</span>
          <span className="group-hover:translate-x-0.5 transition-transform">
            <NorthEastIcon size={14} />
          </span>
        </Link>
      </div>
    </FrostedGlassCard>
  );
}
