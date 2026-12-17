'use client';

import Link from 'next/link';
import { createContext, useContext } from 'react';
import { SettingsGearIcon } from '../components/icons';

export const WorkspaceSosContext = createContext<(() => void) | null>(null);

export function WorkspaceMobileTools() {
  const openSos = useContext(WorkspaceSosContext);
  if (!openSos) return null;

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 md:hidden">
      <button
        type="button"
        onClick={openSos}
        aria-label="Kirim darurat SOS dengan countdown"
        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-rose-50 px-3 text-xs font-bold text-rose-900 hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <span aria-hidden="true" className="size-2 rounded-full bg-rose-600" />
        119 SOS
      </button>
      <Link
        href="/sos"
        aria-label="Buka halaman pengaturan darurat SOS"
        className="inline-flex size-11 items-center justify-center rounded-xl border border-white/30 text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <SettingsGearIcon size={18} />
      </Link>
    </div>
  );
}
