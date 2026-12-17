'use client';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import { useEffect } from 'react';

export function LoginRedirectView() {
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const target = '/masuk' + window.location.search + window.location.hash;
      window.location.replace(target);
    }
  }, []);

  return (
    <main className="grid min-h-dvh place-items-center bg-canvas-bg px-4 text-sm text-text-body">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center">
        <LoadingSkeleton variant="inline" label="Mengalihkan ke halaman masuk" className="mx-auto mb-3" />
        <p className="font-semibold text-slate-800">Mengalihkan ke halaman masuk BantuSehat...</p>
      </div>
    </main>
  );
}
