import { SDMT_SYMBOLS_9 } from '@/domain/services/cognitive-screening';

interface SdmtStageProps {
  symbol: string;
  /** Angka yang ditekan pasien (putar ulang) dan apakah benar. */
  pressed?: number;
  correct?: boolean;
  onPick?: (n: number) => void;
}

/** Kunci simbol–angka, simbol yang harus dicocokkan, dan tombol 1–9. */
export function SdmtStage({ symbol, pressed, correct, onPick }: SdmtStageProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-9 gap-1.5">
        {SDMT_SYMBOLS_9.map((sym, i) => (
          <div key={sym} className="flex flex-col items-center rounded-xl border border-sky-200 bg-slate-50 py-2">
            <span className="text-lg">{sym}</span>
            <span className="text-xs font-extrabold text-navy-800">{i + 1}</span>
          </div>
        ))}
      </div>
      <div className="rounded-3xl border-2 border-sky-200 bg-white py-10 text-center text-7xl text-navy-800 shadow-xs">{symbol}</div>
      <div className="grid grid-cols-3 gap-2">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
          const tone = pressed === n ? (correct ? 'border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500' : 'border-rose-500 bg-rose-50 text-rose-800 ring-2 ring-rose-400') : 'border-sky-200 bg-sky-50 text-navy-800';
          return (
            <button key={n} type="button" disabled={!onPick} onClick={() => onPick?.(n)} className={`rounded-2xl border-2 py-3.5 text-lg font-bold transition disabled:cursor-default ${tone} ${onPick ? 'hover:bg-sky-100' : ''}`}>{n}</button>
          );
        })}
      </div>
    </div>
  );
}
