'use client';

import { useEffect, useState } from 'react';
import {
  consumeOAuthNextPath,
  sanitizeRelativeRedirectPath,
  switchActiveAccountOnServer,
} from '@/data/auth/auth-client';
import { saveOAuthSessionToVault } from '@/data/auth/multi-account-vault';
import { SpinnerIcon } from '../components/icons';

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
    const expiresAt = hashParams.get('expires_at');
    const type = hashParams.get('type');

    if (!accessToken || !refreshToken || type === 'recovery') return;

    let isMounted = true;
    const searchParams = new URLSearchParams(window.location.search);
    const queryNext = searchParams.get('redirect') || searchParams.get('next');
    const storedNext = consumeOAuthNextPath('/app');
    const targetPath = queryNext
      ? sanitizeRelativeRedirectPath(queryNext, storedNext)
      : storedNext;

    const timer = setTimeout(() => {
      if (!isMounted) return;
      setStatus('syncing');

      switchActiveAccountOnServer(
        refreshToken,
        accessToken,
        expiresAt ? parseInt(expiresAt, 10) * 1000 : undefined,
      )
        .then(() => {
          saveOAuthSessionToVault({
            accessToken,
            refreshToken,
            expiresAtSeconds: expiresAt,
          });
          if (isMounted) {
            window.location.replace(targetPath);
          }
        })
        .catch((err) => {
          if (isMounted) {
            setStatus('idle');
            const message =
              err instanceof Error ? err.message : 'Gagal menyambungkan sesi Google.';
            window.location.replace(`/masuk?error=${encodeURIComponent(message)}`);
          }
        });
    }, 0);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, []);

  if (status !== 'syncing') return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex items-center justify-center bg-white/85 backdrop-blur-md p-6"
    >
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-sky-100 bg-white/95 px-8 py-6 shadow-xl text-center">
        <SpinnerIcon className="h-7 w-7 text-sky-600" />
        <p className="text-sm font-bold text-navy-800">
          Menghubungkan akun Google Anda...
        </p>
        <p className="text-xs text-text-muted">
          Mengarahkan ke dashboard BantuSehat.
        </p>
      </div>
    </div>
  );
}
