'use client';

import { useEffect, useState } from 'react';
import { listMeasurementRecords, type MeasurementRecordDto } from '@/composition/measurements';
import {
  BODY_TIMELINE_INSTRUMENTS,
  DAY_STATUS_LABEL,
  buildBodyTimeline,
  type DayStatus,
} from '@/domain/services/body-timeline';
import { ClinicalDetailPage } from '../clinical-detail/clinical-detail-page';
import { WorkspacePanel } from '../workspace/workspace-panel';

const DAY_STYLE: Record<DayStatus, string> = {
  baik: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  perhatian: 'bg-amber-50 text-amber-800 border-amber-200',
  segera: 'bg-rose-50 text-rose-800 border-rose-200',
};

const DATE_FORMAT = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

function dayTitle(date: string): string {
  const d = new Date(`${date}T00:00:00`);
  return Number.isNaN(d.getTime()) ? date : DATE_FORMAT.format(d);
}

async function loadAll(): Promise<MeasurementRecordDto[]> {
  const lists = await Promise.all(
    BODY_TIMELINE_INSTRUMENTS.map((id) => listMeasurementRecords(id, 30).catch(() => [] as MeasurementRecordDto[])),
  );
  return lists.flat();
}

/** Linimasa Tubuh: satu layar berisi semua catatan tubuh per tanggal, dengan status baik/perhatian/segera. */
export function BodyTimelineScreen() {
  const [records, setRecords] = useState<MeasurementRecordDto[] | null>(null);

  useEffect(() => {
    let current = true;
    void loadAll().then((all) => { if (current) setRecords(all); });
    return () => { current = false; };
  }, []);

  const days = records ? buildBodyTimeline(records) : [];

  return (
    <ClinicalDetailPage
      evidenceTopic="overview"
      title="Linimasa Tubuh"
      description="Semua catatan tubuh Anda per tanggal: tensi, gula darah, suhu, oksigen, tidur, detak jantung, dan berat badan. Status tiap hari dihitung dari aturan kesehatan, bukan diagnosis."
      backLabel="Kembali"
    >
      {records === null ? (
        <WorkspacePanel className="p-4 text-sm text-text-muted">Memuat catatan...</WorkspacePanel>
      ) : days.length === 0 ? (
        <WorkspacePanel className="p-4 text-sm text-text-muted">
          Belum ada catatan. Mulai dari menu Catatan Tubuh, misalnya catat tekanan darah atau suhu hari ini.
        </WorkspacePanel>
      ) : (
        days.map((day) => (
          <WorkspacePanel key={day.date} className="space-y-3 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-navy-800">{dayTitle(day.date)}</h2>
              <span className={`rounded-full border px-3 py-1 text-xs font-bold ${DAY_STYLE[day.status]}`}>
                {DAY_STATUS_LABEL[day.status]}
              </span>
            </div>
            <p className="text-sm text-text-muted">{day.summary}</p>
            <ul className="divide-y divide-slate-100">
              {day.entries.map((e) => (
                <li key={e.id} className="py-2">
                  <p className="text-sm font-semibold text-navy-800">{e.time ? `${e.time} · ` : ''}{e.headline}</p>
                  {e.meaning ? <p className="text-xs text-text-muted">{e.meaning}</p> : null}
                </li>
              ))}
            </ul>
          </WorkspacePanel>
        ))
      )}
    </ClinicalDetailPage>
  );
}
