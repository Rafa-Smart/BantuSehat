'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { ANDROID_APK_URL, markOnboardingSeen } from '@/composition/shell';
import { BinoMascot } from '../components/bino-mascot';
import { BrandMark } from '../components/brand-mark';
import { LoadingSkeleton } from '../components/loading-skeleton';
import { WorkspacePageHeader } from '../workspace/workspace-page-header';
import type { OnboardingStep } from './bino-onboarding-experience';

const OnboardingAnimation = dynamic(() => import('./onboarding-animation').then((module) => module.OnboardingAnimation), {
  ssr: false,
  loading: () => <LoadingSkeleton variant="media" className="h-full opacity-40" />,
});

const secondaryAction = 'inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-navy-900 hover:bg-sky-50 disabled:opacity-40';
const primaryAction = 'inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-navy-900 px-4 py-2 text-center text-sm font-bold text-white hover:bg-navy-800';

function OnboardingScene({ step }: { step: OnboardingStep }) {
  const [motionAllowed, setMotionAllowed] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncPreference = () => setMotionAllowed(!preference.matches);
    syncPreference();
    preference.addEventListener('change', syncPreference);
    return () => preference.removeEventListener('change', syncPreference);
  }, []);

  return (
    <div className="relative min-h-72 overflow-hidden rounded-[32px] border border-[#D8EBF4] bg-[linear-gradient(135deg,#D8EBF4,#EAF5FA,#FFFFFF)] sm:min-h-[22rem]">
      {motionAllowed && (
        <div className="absolute inset-2.5" aria-hidden="true">
          <OnboardingAnimation key={step.id} src={`/lottie/introduction/${step.lottieAsset}`} />
        </div>
      )}
      <BinoMascot
        pose={step.pose}
        alt={`Karakter Bino: ${step.title}`}
        className="absolute bottom-2 right-3 h-28 w-auto drop-shadow-md sm:bottom-3 sm:right-5 sm:h-44"
        sizes="(min-width: 640px) 176px, 112px"
      />
    </div>
  );
}

interface OnboardingLayoutProps {
  activeIndex: number;
  steps: OnboardingStep[];
  onSelect: (index: number) => void;
}

export function OnboardingLayout({ activeIndex, steps, onSelect }: OnboardingLayoutProps) {
  const step = steps[activeIndex];
  if (!step) return null;
  const isLast = activeIndex === steps.length - 1;

  return (
    <main data-testid="onboarding-responsive" className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-5 px-4 py-4 sm:px-6 sm:py-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/" className="inline-flex items-center gap-2 font-bold text-navy-900">
          <BrandMark className="size-9" /> BantuSehat
        </Link>
        <div className="flex flex-wrap gap-2">
          <Link href="/masuk" onClick={markOnboardingSeen} className={secondaryAction}>Lewati &amp; Masuk</Link>
          <Link href="/daftar" onClick={markOnboardingSeen} className={secondaryAction}>Daftar Akun</Link>
        </div>
      </div>

      <WorkspacePageHeader title={step.title} eyebrow={step.stepLabel} description={step.description} />

      <div className="grid items-stretch gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)]">
        <OnboardingScene step={step} />
        <section aria-label="Navigasi perkenalan" className="flex min-w-0 flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
          <ol className="space-y-1">
            {steps.map((item, index) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelect(index)}
                  aria-current={index === activeIndex ? 'step' : undefined}
                  className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold transition-colors ${index === activeIndex ? 'bg-sky-100 text-navy-900' : 'text-text-body hover:bg-sky-50'}`}
                >
                  <span className="w-6 shrink-0 text-xs tabular-nums text-sky-800">{index + 1}</span>
                  {item.title}
                </button>
              </li>
            ))}
          </ol>

          <nav aria-label="Langkah perkenalan" className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            <button type="button" disabled={activeIndex === 0} onClick={() => onSelect(activeIndex - 1)} className={secondaryAction}>
              Sebelumnya
            </button>
            {isLast ? (
              <Link href="/masuk" onClick={markOnboardingSeen} className={primaryAction}>Mulai &amp; Masuk</Link>
            ) : (
              <button type="button" onClick={() => onSelect(activeIndex + 1)} className={primaryAction}>Langkah Berikutnya →</button>
            )}
          </nav>
        </section>
      </div>

      <footer className="flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-4 text-sm">
        <Link href="/sos" className="font-semibold text-rose-700 hover:underline">Darurat Medis? Akses SOS 119</Link>
        {ANDROID_APK_URL ? (
          <a href={ANDROID_APK_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-sky-800 hover:underline">Unduh APK</a>
        ) : <span className="text-text-muted">APK belum tersedia</span>}
      </footer>
    </main>
  );
}
