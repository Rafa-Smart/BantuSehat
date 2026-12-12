'use client';

export type ReminderTab = 'reminders' | 'analytics';

interface ReminderTabSwitcherProps {
  activeTab: ReminderTab;
  visibleCount: number;
  onSelect: (tab: ReminderTab) => void;
}

export function ReminderTabSwitcher({ activeTab, visibleCount, onSelect }: ReminderTabSwitcherProps) {
  return (
    <div className="flex items-center gap-1 p-1 bg-surface-pure border border-sky-200 rounded-2xl w-fit text-xs font-bold shadow-xs">
      <button
        type="button"
        onClick={() => onSelect('reminders')}
        className={`px-4 py-2 rounded-xl transition ${
          activeTab === 'reminders'
            ? 'bg-sky-600 text-white shadow-xs'
            : 'text-text-muted hover:text-navy-900'
        }`}
      >
        Jadwal Pengingat ({visibleCount})
      </button>
      <button
        type="button"
        onClick={() => onSelect('analytics')}
        className={`px-4 py-2 rounded-xl transition ${
          activeTab === 'analytics'
            ? 'bg-sky-600 text-white shadow-xs'
            : 'text-text-muted hover:text-navy-900'
        }`}
      >
        Statistik Kepatuhan
      </button>
    </div>
  );
}
