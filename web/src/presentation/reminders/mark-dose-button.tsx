'use client';

import { useState } from 'react';
import { markDoseTaken } from '@/composition/reminders';
import { isDoseTimeReached, type PatientReminder } from '@/domain/entities/reminder';
import { BusySkeleton } from '../components/loading-skeleton';
import { useMinuteClock } from './use-minute-clock';

interface MarkDoseButtonProps {
  reminder: Pick<PatientReminder, 'id' | 'title' | 'type'>;
  time: string;
  className?: string;
}

/** Tombol "Sudah diminum": mencatat satu dosis hari ini dan menampilkan error jika gagal disimpan. */
export function MarkDoseButton({ reminder, time, className = '' }: MarkDoseButtonProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reached = isDoseTimeReached(time, useMinuteClock());

  const handleClick = async () => {
    setPending(true);
    setError(null);
    try {
      await markDoseTaken(reminder, time);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat dosis.');
    } finally {
      setPending(false);
    }
  };

  return (
    <span className="inline-flex shrink-0 flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleClick}
        disabled={pending || !reached}
        title={reached ? undefined : `Belum waktunya (${time})`}
        aria-busy={pending || undefined}
        className={`rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      >
        {pending ? <><BusySkeleton /> Menyimpan…</> : reached ? 'Sudah diminum' : 'Belum waktunya'}
      </button>
      {error && <span role="alert" className="max-w-[12rem] text-right text-[11px] font-semibold text-red-700">{error}</span>}
    </span>
  );
}
