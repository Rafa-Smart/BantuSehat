'use client';

import { useEffect, useState } from 'react';
import { LoadingSkeleton } from '../components/loading-skeleton';

/**
 * Global client handler for Supabase Implicit OAuth hash fragments (`#access_token=...`).
 * Ensures OAuth redirects landing on `/` (Site URL fallback) or `/masuk` / `/login`
 * always exchange into HTTP-only session cookies and navigate to the dashboard.
 */
export function OAuthHashHandler() {
  const [status, setStatus] = useState<'idle' | 'syncing'>('idle');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const rawHash = window.location.hash || '';
    const hash = rawHash.startsWith('#') ? rawHash.substring(1) : rawHash;
    if (!hash) return;

    const hashParams = new URLSearchParams(hash);
    const accessToken = hashParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token');
    const type = hashParams.get('type');

    if (!accessToken || !refreshToken || type === 'recovery') return;

    let isMounted = true;
    const timer = setTimeout(async () => {
      if (!isMounted) return;
      setStatus('syncing');
      try {
        const accountSession = await import('@/composition/account');
        if (!isMounted) return;
        const params = new URLSearchParams(window.location.search);
        const queryNext = params.get('redirect') || params.get('next');
        const storedNext = accountSession.consumeOAuthNextPath('/app');
        const targetPath = queryNext
          ? accountSession.sanitizeRelativeRedirectPath(queryNext, storedNext)
          : storedNext;
        const { account } = await accountSession.switchActiveAccountOnServer({ refreshToken });
        accountSession.saveOAuthSessionToVault({ account });
        if (isMounted) window.location.replace(targetPath);
      } catch (error) {
        if (!isMounted) return;
        setStatus('idle');
        const message = error instanceof Error ? error.message : 'Gagal menyambungkan sesi Google.';
        window.location.replace(`/masuk?error=${encodeURIComponent(message)}`);
      }
    }, 0);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, []);

  if (status !== 'syncing') return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-50/95 p-6"
    >
      <div className="w-full max-w-sm space-y-3 rounded-3xl border border-sky-100 bg-white px-6 py-6 shadow-sm">
        <p className="text-sm font-bold text-navy-800">
          Menghubungkan akun Google Anda...
        </p>
        <LoadingSkeleton variant="form" count={1} label="Menghubungkan akun Google" />
      </div>
    </div>
  );
}
