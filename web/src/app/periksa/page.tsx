'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { HandshakeReviewScreen } from '@/presentation/handshake/handshake-review-screen';

function PeriksaContent() {
  const searchParams = useSearchParams();
  const initialSessionId = searchParams.get('id') || '';
  const initialPin = searchParams.get('pin') || '';

  return (
    <HandshakeReviewScreen
      initialSessionId={initialSessionId}
      initialPin={initialPin}
    />
  );
}

export default function DoctorPeriksaPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gray-50 text-gray-500 text-xs">
          <div className="flex items-center gap-2">
            <svg className="animate-spin w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24">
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
