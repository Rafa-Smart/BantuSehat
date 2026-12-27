'use client';

import type { ReactNode } from 'react';
import { GUIDED_BRIEFS, gateCopy, type GuidedSide, type GuidedTestId } from '@/domain/early-detection/guided-steps';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { TestGuideCard } from '@/presentation/components/test-guide-card';
import type { TestGuideId } from '@/domain/early-detection/test-guides';

const PRIMARY = 'w-full rounded-2xl bg-navy-800 px-5 py-4 text-base font-bold text-white transition hover:bg-navy-700';

/** Layar pembuka: untuk apa tes, persiapan, langkah lengkap, lalu satu tombol mulai. */
export function GuidedIntro({ test, guideId, children, startLabel = 'Mulai tes', onStart }: { test: GuidedTestId; guideId: TestGuideId; children?: ReactNode; startLabel?: string; onStart: () => void }) {
  const brief = GUIDED_BRIEFS[test];
  return (
    <FrostedGlassCard padding="p-6 sm:p-8" className="space-y-5">
      <TestGuideCard id={guideId} />
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-[15px] leading-relaxed text-text-body">
        <strong className="text-navy-900">Posisi: </strong>{brief.position}
      </div>
      {children}
      <p className="text-sm text-text-muted">
        {brief.kind === 'eye' ? 'Sistem akan memandu mata kanan lebih dulu, lalu mata kiri. Anda tinggal mengikuti petunjuk.' : 'Sistem akan memandu tangan kanan lebih dulu, lalu tangan kiri. Anda tinggal mengikuti petunjuk.'}
      </p>
      <button type="button" onClick={onStart} className={PRIMARY}>{startLabel}</button>
    </FrostedGlassCard>
  );
}

/** Layar jeda sebelum tiap sisi: cara menutup mata/menyiapkan tangan, apa yang dilakukan, dan mengapa. */
export function GuidedGate({ test, side, children, onReady }: { test: GuidedTestId; side: GuidedSide; children?: ReactNode; onReady: () => void }) {
  const brief = GUIDED_BRIEFS[test];
  const copy = gateCopy(brief.kind, side);
  return (
    <FrostedGlassCard padding="p-6 sm:p-8" className="space-y-5">
      <header className="space-y-1">
        <p className="text-xs font-bold text-sky-700">{copy.counter}</p>
        <h2 className="text-xl font-extrabold text-navy-900">{copy.heading}</h2>
      </header>
      <p className="rounded-2xl bg-sky-50 p-4 text-base font-semibold leading-relaxed text-navy-900">{copy.instruction}</p>
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-navy-900">Yang akan Anda lakukan</h3>
        <ol className="space-y-2">
          {brief.actions.map((a, i) => (
            <li key={a} className="flex gap-3 text-[15px] leading-relaxed text-text-body">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-white">{i + 1}</span>
              <span>{a}</span>
            </li>
          ))}
        </ol>
      </div>
      <p className="text-sm leading-relaxed text-text-muted"><strong className="text-navy-800">Mengapa: </strong>{brief.why}</p>
      {children}
      <button type="button" onClick={onReady} className={PRIMARY}>{copy.button}</button>
    </FrostedGlassCard>
  );
}
