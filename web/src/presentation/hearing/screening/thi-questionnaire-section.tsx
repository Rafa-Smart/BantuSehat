'use client';

import { THI_QUESTIONS_25 } from '@/domain/services/thi-questionnaire';
import type { Dispatch, SetStateAction } from 'react';
import { ThiSubscaleChart, type ThiEvaluation } from './thi-subscale-chart';

interface Props {
  thiPage: number;
  setThiPage: Dispatch<SetStateAction<number>>;
  thiAnswers: Record<number, number>;
  setThiAnswers: Dispatch<SetStateAction<Record<number, number>>>;
  answeredCount: number;
  thiEval: ThiEvaluation;
}

export function ThiQuestionnaireSection({ thiPage, setThiPage, thiAnswers, setThiAnswers, answeredCount, thiEval }: Props) {
  const pageQuestions = THI_QUESTIONS_25.slice(thiPage * 5, thiPage * 5 + 5);
  return (
      <div className="space-y-3 border-t border-slate-200 pt-4">
        <div className="flex items-center justify-between text-xs font-bold text-navy-800">
          <span>2. Kuesioner THI-25 · Halaman {thiPage + 1}/5</span>
          <span>{answeredCount}/25 terjawab</span>
        </div>
        {pageQuestions.map((q) => (
          <div
            key={q.number}
            className="space-y-2 rounded-xl border border-sky-200/70 bg-slate-50/70 p-3.5"
          >
            <p className="text-sm text-navy-800">
              {q.number}. {q.text}
            </p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  [0, 'Tidak (0)'],
                  [2, 'Kadang (2)'],
                  [4, 'Ya (4)'],
                ] as const
              ).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() =>
                    setThiAnswers((prev) => ({ ...prev, [q.number]: val }))
                  }
                  className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                    thiAnswers[q.number] === val
                      ? 'border-navy-800 bg-navy-800 text-white'
                      : 'border-slate-200 bg-white text-navy-800'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        ))}

        <div className="flex gap-2">
          <button
            type="button"
            disabled={thiPage === 0}
            onClick={() => setThiPage((p) => Math.max(0, p - 1))}
            className="flex-1 rounded-xl border border-slate-300 py-2 text-xs font-semibold text-navy-800 disabled:opacity-40"
          >
            Sebelumnya
          </button>
          <button
            type="button"
            disabled={thiPage >= 4}
            onClick={() => setThiPage((p) => Math.min(4, p + 1))}
            className="flex-1 rounded-xl border border-slate-300 py-2 text-xs font-semibold text-navy-800 disabled:opacity-40"
          >
            Berikutnya
          </button>
        </div>

        {answeredCount < 25 ? (
          <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4">
            <p className="text-xs font-semibold text-navy-800">
              Terjawab {answeredCount}/25 pertanyaan — lengkapi semua 25 butir di seluruh halaman untuk melihat skor &amp; derajat THI-25.
            </p>
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4">
              <p className="text-sm font-bold text-navy-800">
                Skor THI-25: {thiEval.totalScore}/100 · {thiEval.gradeLabel}
              </p>
              <p className="mt-1 text-xs text-text-body">{thiEval.summary}</p>
            </div>

            <ThiSubscaleChart thiEval={thiEval} />
          </>
        )}
      </div>
  );
}
