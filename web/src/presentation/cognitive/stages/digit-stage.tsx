/** Satu angka besar yang diperlihatkan lalu hilang. */
export function DigitShowStage({ digit }: { digit: string }) {
  return (
    <div className="flex h-44 items-center justify-center rounded-3xl bg-navy-800 text-8xl font-black text-white sm:h-56">{digit}</div>
  );
}

const KEY = 'rounded-2xl border-2 border-slate-200 bg-white py-3.5 text-lg font-bold text-navy-800 transition disabled:cursor-default';

interface DigitPadStageProps {
  value: string;
  onDigit?: (d: string) => void;
  onBackspace?: () => void;
  onSubmit?: () => void;
  /** Hasil jawaban pada putar ulang. */
  correct?: boolean;
}

/** Layar ketik jawaban angka: kotak isian dan tombol 0–9. */
export function DigitPadStage({ value, onDigit, onBackspace, onSubmit, correct }: DigitPadStageProps) {
  const tone = correct === undefined ? 'border-sky-200 bg-slate-50' : correct ? 'border-emerald-500 bg-emerald-50' : 'border-rose-500 bg-rose-50';
  return (
    <div className="space-y-3">
      <div className={`rounded-2xl border-2 py-4 text-center text-3xl font-extrabold tracking-widest text-navy-800 ${tone}`}>{value || '• • •'}</div>
      <div className="grid grid-cols-3 gap-2">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" disabled={!onDigit} onClick={() => onDigit?.(d)} className={`${KEY} ${onDigit ? 'hover:bg-sky-50' : ''}`}>{d}</button>
        ))}
        <button type="button" disabled={!onBackspace} onClick={onBackspace} className={`${KEY} text-sm`}>Hapus</button>
        <button type="button" disabled={!onDigit} onClick={() => onDigit?.('0')} className={`${KEY} ${onDigit ? 'hover:bg-sky-50' : ''}`}>0</button>
        <button type="button" disabled={!onSubmit || !value} onClick={onSubmit} className="rounded-2xl bg-navy-800 py-3.5 text-sm font-bold text-white disabled:opacity-40">Kirim</button>
      </div>
    </div>
  );
}
