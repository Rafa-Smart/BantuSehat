'use client';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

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
            <LoadingSkeleton variant="inline" label="Memproses permintaan" />
            <span>Memuat Portal Dokter...</span>
          </div>
        </div>
      }
    >
      <PeriksaContent />
    </Suspense>
  );
}
