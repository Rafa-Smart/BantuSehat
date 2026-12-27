'use client';

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { HEARING_FREQUENCIES_HZ } from '@/domain/services/hearing-screening';
import type { HwView } from './hearing-types';

interface Props {
  hwView: HwView;
  playingTone: boolean;
  promptPlayed: boolean;
  playCurrentHwPrompt: () => void;
  recordHwResponse: (heard: boolean) => Promise<void>;
}

function stepLabel(view: HwView): string {
  const ear = view.ear === 'right' ? 'telinga kanan' : 'telinga kiri';
  return view.retest ? `Pengulangan 1000 Hz · ${ear}` : `${ear[0]?.toUpperCase()}${ear.slice(1)}`;
}

export function PureToneActiveView({ hwView, playingTone, promptPlayed, playCurrentHwPrompt, recordHwResponse }: Props) {
  const percent = Math.round(hwView.progressFraction * 100);
  const canAnswer = promptPlayed && !playingTone;
  const answerHint = !promptPlayed
    ? 'Putar nada dulu (langkah 1). Setelah itu tombol jawaban aktif.'
    : playingTone
      ? 'Dengarkan sampai nada selesai…'
      : 'Nada sudah diputar. Pilih jawaban Anda. Boleh putar ulang bila perlu.';
  return (
    <FrostedGlassCard padding="p-5 sm:p-6" className="space-y-5">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3 text-xs font-bold text-navy-800">
          <span className="rounded-full bg-sky-100 px-3 py-1 text-sky-800">{stepLabel(hwView)}</span>
          <span>{hwView.retest ? 'Hampir selesai' : `Nada ${hwView.freqIndex + 1} dari ${HEARING_FREQUENCIES_HZ.length}`}</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-sky-100" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Kemajuan tes nada">
          <div className="h-full rounded-full bg-sky-600 transition-all" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <div className="rounded-2xl border border-sky-200/80 bg-slate-50/80 px-4 py-10 text-center sm:py-14">
        <p className="text-lg font-semibold text-navy-800">1. Tekan tombol, lalu dengarkan baik-baik</p>
        <button
          type="button"
          disabled={playingTone}
          onClick={playCurrentHwPrompt}
          className="mt-4 min-h-16 w-full max-w-sm rounded-2xl bg-sky-600 px-6 py-4 text-lg font-bold text-white shadow-xs transition hover:bg-sky-700 disabled:opacity-60"
        >
          {playingTone ? 'Sedang memutar…' : promptPlayed ? 'Putar Ulang Nada' : 'Putar Nada'}
        </button>
        <p className="mt-2 text-xs text-text-muted">Bunyi bisa sangat pelan atau bahkan hening. Boleh diputar ulang sebelum menjawab.</p>
      </div>

      <div className="space-y-3">
        <p className={`text-center text-lg font-semibold ${canAnswer ? 'text-navy-800' : 'text-slate-400'}`}>2. Apakah Anda mendengar bunyi?</p>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" disabled={!canAnswer} onClick={() => void recordHwResponse(false)} className="min-h-16 rounded-2xl border-2 border-slate-300 bg-white py-4 text-lg font-bold text-navy-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">
            Tidak Terdengar
          </button>
          <button type="button" disabled={!canAnswer} onClick={() => void recordHwResponse(true)} className="min-h-16 rounded-2xl bg-navy-800 py-4 text-lg font-bold text-white transition hover:bg-navy-700 disabled:cursor-not-allowed disabled:opacity-40">
            Terdengar
          </button>
        </div>
        <p className="text-center text-xs text-text-muted">{answerHint}</p>
      </div>
    </FrostedGlassCard>
  );
}
