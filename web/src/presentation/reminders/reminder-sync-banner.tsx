'use client';

import { useEffect, useState } from 'react';
import { getReminderSyncStatus, syncRemindersWithCloud, type ReminderSyncStatus } from '@/composition/reminders';

/** Memberi tahu bila pengingat belum tersinkron ke akun, agar tidak terlihat "hilang" di perangkat lain. */
export function ReminderSyncBanner() {
  const [status, setStatus] = useState<ReminderSyncStatus | null>(null);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    const refresh = () => setStatus(getReminderSyncStatus());
    refresh();
    window.addEventListener('healty:reminders-updated', refresh);
    return () => window.removeEventListener('healty:reminders-updated', refresh);
  }, []);

  if (!status) return null;

  const retry = async () => {
    setRetrying(true);
    await syncRemindersWithCloud();
    setStatus(getReminderSyncStatus());
    setRetrying(false);
  };

  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <span>{status.message}</span>
      <button
        type="button"
        onClick={retry}
        disabled={retrying}
        className="min-h-[44px] rounded-xl border border-amber-400 bg-white px-4 text-xs font-bold disabled:opacity-60"
      >
        {retrying ? 'Mencoba…' : 'Coba lagi'}
      </button>
    </div>
  );
}
