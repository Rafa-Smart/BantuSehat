'use client';

import { useState } from 'react';
import { formatSoapDayLabel, groupSoapByDay, type DatedSoapRecord } from '@/domain/soap/soap-day-groups';

export interface SoapDayGroupItem extends DatedSoapRecord {
  record_id: string;
  record_number: string;
  chief_complaint: string;
  clinical_summary: string;
}

interface SoapDayGroupListProps {
  items: readonly SoapDayGroupItem[];
  onSelectRecord: (recordId: string) => void;
  /** Bila ada, tiap catatan punya tombol hapus. */
  onDeleteRecord?: (recordId: string) => void;
}

function formatTime(value: string): string {
  return new Date(value).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

/** Riwayat SOAP per hari. Tiap hari bisa dibuka menjadi timeline catatan dengan jamnya. */
export function SoapDayGroupList({ items, onSelectRecord, onDeleteRecord }: SoapDayGroupListProps) {
  const groups = groupSoapByDay(items);
  const [openDays, setOpenDays] = useState<ReadonlySet<string>>(() => new Set(groups[0] ? [groups[0].dayKey] : []));

  const toggleDay = (dayKey: string) =>
    setOpenDays((prev) => {
      const next = new Set(prev);
      if (next.has(dayKey)) next.delete(dayKey);
      else next.add(dayKey);
      return next;
    });

  return (
    <ul className="space-y-2" aria-label="Riwayat SOAP per hari">
      {groups.map((group) => {
        const isOpen = openDays.has(group.dayKey);
        return (
          <li key={group.dayKey || 'unknown'} className="rounded-xl border border-slate-200">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggleDay(group.dayKey)}
              className="flex w-full items-center justify-between gap-3 p-3 text-left hover:bg-slate-50"
            >
              <span>
                <span className="block text-sm font-bold text-slate-900">{formatSoapDayLabel(group.dayKey)}</span>
                <span className="text-xs text-slate-500">{group.items.length} catatan</span>
              </span>
              <span aria-hidden="true" className="text-slate-500">{isOpen ? '▾' : '▸'}</span>
            </button>
            {isOpen && (
              <ol className="space-y-2 border-t border-slate-100 p-3">
                {group.items.map((item) => (
                  <li key={item.record_id} className="flex items-stretch gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectRecord(item.record_id)}
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 p-3 text-left hover:border-sky-400 hover:bg-sky-50"
                    >
                      <span className="block text-xs font-bold text-sky-800">
                        {formatTime(item.created_at)} • {item.record_number}
                      </span>
                      <span className="mt-1 block break-words text-sm font-semibold text-slate-800">
                        {item.chief_complaint || 'Ringkasan konsultasi'}
                      </span>
                      <span className="mt-1 block break-words text-xs text-slate-500">
                        {item.clinical_summary || item.record_number}
                      </span>
                    </button>
                    {onDeleteRecord && (
                      <button
                        type="button"
                        aria-label={`Hapus catatan ${item.record_number}`}
                        onClick={() => onDeleteRecord(item.record_id)}
                        className="min-h-11 shrink-0 rounded-lg border border-rose-200 px-3 text-xs font-bold text-rose-700 hover:bg-rose-50"
                      >
                        Hapus
                      </button>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </li>
        );
      })}
    </ul>
  );
}
