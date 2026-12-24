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
          ['reaction', 'Kecepatan Reaksi'],
          ['recall', 'Ingat 5 Kata'],
          ['trail', 'Sambung Titik A'],
          ['tmt_b', 'Sambung Titik B'],
          ['stroop', 'Warna & Kata'],
          ['digit_span', 'Ingat Angka'],
          ['sdmt', 'Cocokkan Simbol'],
          ['clock_drawing', 'Menggambar Jam'],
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
