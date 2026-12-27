const KEY_BTN = 'rounded-2xl border-2 px-6 py-3 text-lg font-bold transition disabled:cursor-default';

/** Langkah 1: kata yang harus dihafal, satu kartu besar per kata. */
export function RecallWordsStage({ words }: { words: readonly string[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {words.map((w, i) => (
        <div key={w} className="flex flex-col items-center rounded-3xl border border-sky-200 bg-sky-50 px-4 py-6 shadow-xs">
          <span className="text-xs font-bold text-sky-700">Kata {i + 1}</span>
          <span className="mt-1 text-3xl font-extrabold text-navy-800">{w}</span>
        </div>
      ))}
    </div>
  );
}

interface RecallMathStageProps {
  index: number;
  total: number;
  prompt: string;
  choices: readonly number[];
  chosen?: number;
  correct?: boolean;
  onPick?: (choice: number) => void;
}

/** Langkah 2: soal hitung pengalih dengan tiga pilihan jawaban. */
export function RecallMathStage({ index, total, prompt, choices, chosen, correct, onPick }: RecallMathStageProps) {
  return (
    <div className="space-y-5 text-center">
      <p className="text-xs font-bold text-text-muted">Soal pengalih {index + 1} dari {total}</p>
      <p className="rounded-3xl border border-sky-200 bg-white py-8 text-4xl font-extrabold text-navy-800 shadow-xs">{prompt}</p>
      <div className="flex flex-wrap justify-center gap-3">
        {choices.map((c) => {
          const picked = chosen === c;
          const tone = picked ? (correct ? 'border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500' : 'border-rose-500 bg-rose-50 text-rose-800 ring-2 ring-rose-400') : 'border-sky-200 bg-sky-50 text-navy-800';
          return (
            <button key={c} type="button" disabled={!onPick} onClick={() => onPick?.(c)} className={`${KEY_BTN} min-w-20 ${tone} ${onPick ? 'hover:bg-sky-100' : ''}`}>
              {c}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface RecallAnswerStageProps {
  free: string;
  pool: readonly string[];
  picked: readonly string[];
  onFreeChange?: (value: string) => void;
  onToggle?: (word: string) => void;
}

/** Langkah 3: kata yang diingat sendiri, lalu memilih kembali dari daftar. */
export function RecallAnswerStage({ free, pool, picked, onFreeChange, onToggle }: RecallAnswerStageProps) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-sm font-bold text-navy-800">A. Tulis kata yang Anda ingat (boleh dikosongkan)</p>
        <input
          type="text"
          value={free}
          readOnly={!onFreeChange}
          onChange={(e) => onFreeChange?.(e.target.value)}
          placeholder="Contoh: meja, melati, sepeda"
          className="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-base text-navy-800"
        />
      </div>
      <div className="space-y-2">
        <p className="text-sm font-bold text-navy-800">B. Pilih 5 kata yang tadi ditampilkan</p>
        <div className="flex flex-wrap gap-2">
          {pool.map((w) => (
            <button
              key={w}
              type="button"
              disabled={!onToggle}
              onClick={() => onToggle?.(w)}
              className={`rounded-2xl border-2 px-4 py-2 text-base font-semibold transition disabled:cursor-default ${picked.includes(w) ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-200 bg-white text-navy-800'}`}
            >
              {w}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
