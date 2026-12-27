'use client';

import type { CognitiveTaskType } from '../cognitive-screening-helpers';
import { PillTabs } from '../../components/pill-tabs';

const TASKS = [
  ['reaction', 'Kecepatan Reaksi'],
  ['recall', 'Ingat 5 Kata'],
  ['trail', 'Sambung Titik A'],
  ['tmt_b', 'Sambung Titik B'],
  ['stroop', 'Warna & Kata'],
  ['digit_span', 'Ingat Angka'],
  ['sdmt', 'Cocokkan Simbol'],
] as const;

export function CognitiveTaskPicker({
  selectedTask,
  onSelect,
}: {
  selectedTask: CognitiveTaskType;
  onSelect: (id: CognitiveTaskType) => void;
}) {
  return <PillTabs label="Pilih tes daya pikir" tabs={TASKS} selected={selectedTask} onSelect={onSelect} />;
}
