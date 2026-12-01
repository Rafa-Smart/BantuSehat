'use client';

import { Suspense, useSyncExternalStore } from 'react';
import { useSearchParams } from 'next/navigation';
import { HandshakeReviewScreen } from '@/presentation/handshake/handshake-review-screen';

function subscribeToLocationHash(callback: () => void) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}

function getLocationHash() {
  return window.location.hash;
}

function getServerLocationHash() {
  return '';
}

function PeriksaContent() {
  const searchParams = useSearchParams();
  const locationHash = useSyncExternalStore(
    subscribeToLocationHash,
    getLocationHash,
    getServerLocationHash,
  );
  const fragmentParams = new URLSearchParams(locationHash.slice(1));
  const initialSessionId = searchParams.get('id') || fragmentParams.get('id') || '';
  const initialPin = searchParams.get('pin') || fragmentParams.get('pin') || '';

  return (
    <HandshakeReviewScreen
      initialSessionId={initialSessionId}
      initialPin={initialPin}
    />
  );
}

export function PeriksaPageClient() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center bg-sky-50 text-text-body text-xs">
          <div className="flex items-center gap-2">
            <svg className="animate-spin w-4 h-4 text-sky-700" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span>Memuat Portal Dokter...</span>
          </div>
        </div>
      }
    >
      <PeriksaContent />
    </Suspense>
  );
}
