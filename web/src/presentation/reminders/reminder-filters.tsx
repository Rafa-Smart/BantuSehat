'use client';

import type { PatientReminder, ReminderCategory } from '@/domain/entities/reminder';

interface ReminderFiltersProps {
  selectedCategory: 'all' | ReminderCategory;
  visibleReminders: PatientReminder[];
  onSelect: (category: 'all' | ReminderCategory) => void;
}

export function ReminderFilters({ selectedCategory, visibleReminders, onSelect }: ReminderFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => onSelect('all')}
        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
          selectedCategory === 'all'
            ? 'bg-navy-900 text-white shadow-xs'
            : 'bg-surface-pure text-text-muted border border-slate-200 hover:text-navy-900'
        }`}
      >
        Semua ({visibleReminders.length})
      </button>
      <button
        type="button"
        onClick={() => onSelect('medication')}
        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
          selectedCategory === 'medication'
            ? 'bg-navy-900 text-white shadow-xs'
            : 'bg-surface-pure text-text-muted border border-slate-200 hover:text-navy-900'
        }`}
      >
        Obat ({visibleReminders.filter((r) => r.type === 'medication').length})
      </button>
      <button
        type="button"
        onClick={() => onSelect('wound_care')}
        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
          selectedCategory === 'wound_care'
            ? 'bg-navy-900 text-white shadow-xs'
            : 'bg-surface-pure text-text-muted border border-slate-200 hover:text-navy-900'
        }`}
      >
        Rawat Luka ({visibleReminders.filter((r) => r.type === 'wound_care').length})
      </button>
    </div>
  );
}
