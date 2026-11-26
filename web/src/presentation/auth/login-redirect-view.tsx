'use client';

import { useEffect } from 'react';

export function LoginRedirectView() {
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const target = '/masuk' + window.location.search + window.location.hash;
      window.location.replace(target);
    }
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 font-sans text-sm text-slate-600">
      <div className="text-center p-6 bg-white rounded-2xl shadow-sm border border-slate-200">
        <div className="w-8 h-8 border-3 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="font-semibold text-slate-800">Mengalihkan ke halaman masuk BantuSehat...</p>
      </div>
    </div>
  );
}
