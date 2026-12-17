import Link from 'next/link';
import { Suspense, type ReactNode } from 'react';
import { BrandMark } from '../components/brand-mark';
import { LoadingSkeleton } from '../components/loading-skeleton';

export function AccountPageFrame({ children, label }: { children: ReactNode; label: string }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-canvas-bg px-4 py-6 sm:py-10">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white md:grid-cols-[minmax(13rem,.75fr)_minmax(0,1.25fr)]">
        <div className="flex items-center justify-between gap-3 bg-navy-900 px-4 py-4 text-white sm:px-6 md:flex-col md:items-start md:p-8">
          <Link href="/" aria-label="BantuSehat, kembali ke beranda" className="inline-flex min-w-0 items-center gap-2 font-bold text-white">
            <BrandMark className="size-10 shrink-0" />
            <span>BantuSehat</span>
          </Link>
          <Link href="/privasi" className="py-2 text-sm font-semibold text-sky-100 underline-offset-4 hover:underline">
            Kebijakan Privasi
          </Link>
        </div>
        <div className="min-w-0 p-4 sm:p-8 lg:p-10">
          <Suspense fallback={<LoadingSkeleton variant="page" count={1} label={label} />}>
            {children}
          </Suspense>
        </div>
      </div>
    </main>
  );
}
