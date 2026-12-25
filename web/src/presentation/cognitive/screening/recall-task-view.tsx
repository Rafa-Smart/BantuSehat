'use client';

import { RECALL_WORD_SETS } from '@/domain/services/cognitive-screening';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import type { RecallTask } from './use-recall-task';

export function RecallTaskView({ ageConfirmed, task }: { ageConfirmed: boolean; task: RecallTask }) {
  const { recallStep, recallMathIdx, freeRecallInput, setFreeRecallInput, pickedWords, setPickedWords, recognitionPool } = task;
  const currentRecallSet = RECALL_WORD_SETS[task.recallSetIdx]!;
  return (
    <FrostedGlassCard padding="p-6" className="space-y-4">
      <h2 className="text-base font-bold text-navy-800">Tes Ingat 5 Kata (Acak)</h2>
      {recallStep === 0 ? (
        <button
          type="button"
          disabled={!ageConfirmed}
          onClick={task.startRecall}
          className="rounded-xl bg-sky-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          Mulai Tes Ingat 5 Kata
        </button>
      ) : recallStep === 1 ? (
        <div className="space-y-3">
          <p className="text-sm text-navy-800">Hafalkan 5 kata berikut:</p>
          <div className="flex flex-wrap gap-2">
            {currentRecallSet.targets.map((w) => (
              <span
                key={w}
                className="rounded-xl bg-sky-100 px-4 py-2 text-base font-extrabold text-navy-800"
              >
                {w}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => task.setRecallStep(2)}
            className="rounded-xl bg-navy-800 px-5 py-2.5 text-sm font-bold text-white"
          >
            Sudah Hafal, Lanjut ke Soal Pengalih
          </button>
        </div>
      ) : recallStep === 2 ? (
        <div className="space-y-3">
          <p className="text-sm font-bold text-navy-800">
            Soal Pengalih ({recallMathIdx + 1}/{currentRecallSet.mathDistractors.length}):{' '}
            {currentRecallSet.mathDistractors[recallMathIdx]?.prompt}
          </p>
          <div className="flex flex-wrap gap-2">
            {currentRecallSet.mathDistractors[recallMathIdx]?.choices.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => task.answerRecallMath(c)}
                className="rounded-xl border border-sky-300 bg-sky-50 px-5 py-2 text-sm font-bold text-navy-800 hover:bg-sky-100"
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-navy-800">
              Langkah A · Ingat Sendiri (opsional): ketik kata yang diingat
            </label>
            <input
              type="text"
              value={freeRecallInput}
              onChange={(e) => setFreeRecallInput(e.target.value)}
              placeholder="Contoh: meja, melati, sepeda..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-bold text-navy-800">
              Langkah B · Kenali Kembali: pilih 5 kata yang tadi ditampilkan
            </p>
            <div className="flex flex-wrap gap-2">
              {recognitionPool.map((w) => {
                const sel = pickedWords.includes(w);
                return (
                  <button
                    key={w}
                    type="button"
                    onClick={() =>
                      setPickedWords((prev) =>
                        sel ? prev.filter((x) => x !== w) : [...prev, w],
                      )
                    }
                    className={`rounded-xl border px-3.5 py-1.5 text-sm font-semibold ${
                      sel
                        ? 'border-sky-600 bg-sky-600 text-white'
                        : 'border-slate-200 bg-white text-navy-800'
                    }`}
                  >
                    {w}
                  </button>
                );
              })}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void task.finishRecall()}
            className="rounded-xl bg-navy-800 px-5 py-2.5 text-sm font-bold text-white"
          >
            Simpan Jawaban Memori
          </button>
        </div>
      )}
    </FrostedGlassCard>
  );
}
