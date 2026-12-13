'use client';

import type { CognitiveTaskType } from '../cognitive-screening-helpers';

export function CognitiveTaskPicker({
  selectedTask,
  onSelect,
}: {
  selectedTask: CognitiveTaskType;
  onSelect: (id: CognitiveTaskType) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {(
        [
          ['reaction', 'PVT Reaksi'],
          ['recall', 'Memori 5 Kata'],
          ['trail', 'TMT-A (15)'],
          ['tmt_b', 'TMT-B (16)'],
          ['stroop', 'Stroop (24)'],
          ['digit_span', 'Digit Span'],
          ['sdmt', 'SDMT (90s)'],
          ['clock_drawing', 'Gambar Jam'],
        ] as const
      ).map(([id, label]) => (
        <button
          key={id}
          type="button"
          onClick={() => onSelect(id)}
          className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
            selectedTask === id
              ? 'border-navy-800 bg-navy-800 text-white'
              : 'border-sky-200 bg-white text-navy-800 hover:bg-sky-50'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
