import { STROOP_COLORS } from '@/domain/services/cognitive-screening';

interface StroopStageProps {
  word: string;
  inkCss: string | undefined;
  /** Indeks warna yang dipilih pasien (putar ulang) dan indeks warna tinta yang benar. */
  chosenIdx?: number;
  correctIdx?: number;
  onPick?: (idx: number) => void;
}

function pickClass(idx: number, chosenIdx: number | undefined, correctIdx: number | undefined): string {
  if (chosenIdx === undefined || idx !== chosenIdx) return 'border-slate-200 bg-white text-navy-800';
  return idx === correctIdx ? 'border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500' : 'border-rose-500 bg-rose-50 text-rose-800 ring-2 ring-rose-400';
}

/** Satu butir Stroop: kata berwarna dan empat pilihan warna. */
export function StroopStage({ word, inkCss, chosenIdx, correctIdx, onPick }: StroopStageProps) {
  return (
    <div className="space-y-4">
      <div className="flex min-h-40 items-center justify-center rounded-3xl border border-sky-200 bg-white py-10 shadow-xs">
        <span className="text-5xl font-black tracking-widest" style={{ color: inkCss }}>{word}</span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STROOP_COLORS.map((c, idx) => (
          <button
            key={c.label}
            type="button"
            disabled={!onPick}
            onClick={() => onPick?.(idx)}
            className={`rounded-2xl border-2 py-4 text-sm font-bold transition disabled:cursor-default ${pickClass(idx, chosenIdx, correctIdx)} ${onPick ? 'hover:bg-sky-50' : ''}`}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}
