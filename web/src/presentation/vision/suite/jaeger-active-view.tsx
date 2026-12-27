'use client';

import { JAEGER_LEVELS, JAEGER_PASSAGES, buildJaegerChoices, jaegerFontSizePx } from '@/domain/services/vision-suite';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import type { JaegerSession } from './use-jaeger-session';

/** Satu mata pada tes baca dekat: baca kalimat, pilih kata yang ada di kalimat; huruf makin kecil. */
export function JaegerActiveView({ session, pixelsPerMm }: { session: JaegerSession; pixelsPerMm: number }) {
  const { jaegerEye, jaegerStepIdx, handleJaegerOption } = session;
  const level = JAEGER_LEVELS[jaegerStepIdx] ?? 14;
  const passage = JAEGER_PASSAGES[level] ?? JAEGER_PASSAGES[14]!;

  return (
    <FrostedGlassCard padding="p-6 sm:p-8" className="space-y-5">
      <header className="space-y-1">
        <p className="text-xs font-bold text-sky-700">
          Mata {jaegerEye === 0 ? 'kanan' : 'kiri'} · soal {jaegerStepIdx + 1} dari {JAEGER_LEVELS.length} · huruf J{level} ({passage.mEquivalent})
        </p>
        <h2 className="text-xl font-extrabold text-navy-900">Baca kalimat ini, lalu pilih kata yang ada di dalamnya</h2>
        <p className="text-sm text-text-muted">Tutup mata {jaegerEye === 0 ? 'kiri' : 'kanan'}. Setiap soal hurufnya lebih kecil. Bila sudah tidak terbaca, tekan &quot;Tidak terbaca&quot;.</p>
      </header>
      <div className="rounded-2xl border border-sky-200 bg-white p-5">
        <p style={{ fontSize: `${jaegerFontSizePx(level, pixelsPerMm)}px` }} className="leading-relaxed text-navy-950">
          {passage.sentence}
        </p>
      </div>
      <p className="text-sm font-bold text-navy-800">Kata mana yang ada di kalimat di atas?</p>
      <div className="grid grid-cols-2 gap-2">
        {buildJaegerChoices(passage, jaegerEye * 97 + level * 31).map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => handleJaegerOption(opt)}
            className="rounded-2xl border-2 border-sky-200 bg-white px-3 py-3.5 text-sm font-bold text-navy-800 transition hover:bg-sky-50"
          >
            {opt}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => handleJaegerOption(null)} className="w-full rounded-2xl border-2 border-slate-200 px-3 py-3 text-sm font-semibold text-text-muted hover:text-navy-800">
        Tidak terbaca
      </button>
    </FrostedGlassCard>
  );
}
