import { Suspense, type ReactNode } from 'react';
import { LoadingSkeleton } from '../components/loading-skeleton';
import { AccountBrandPanel } from './account-brand-panel';

export function AccountPageFrame({ children, label }: { children: ReactNode; label: string }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-canvas-bg px-4 py-6 sm:py-10">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_24px_60px_rgba(11,45,61,.10)] md:grid-cols-[minmax(15rem,.8fr)_minmax(0,1.2fr)]">
        <AccountBrandPanel />
        <div className="min-w-0 p-4 sm:p-8 lg:p-10">
          <Suspense fallback={<LoadingSkeleton variant="page" count={1} label={label} />}>
            {children}
          </Suspense>
        </div>
      </div>
    </main>
  );
}
