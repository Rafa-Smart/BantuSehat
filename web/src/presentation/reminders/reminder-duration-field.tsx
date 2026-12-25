import { addDaysISO, type useReminderForm } from './use-reminder-form';

type DurationFieldProps = Pick<ReturnType<typeof useReminderForm>, 'newStartDate' | 'newEndDate' | 'setNewEndDate'>;
const durationOptions = [7, 14, 30];

export function ReminderDurationField({ newStartDate, newEndDate, setNewEndDate }: DurationFieldProps) {
  const startFrom = new Date(`${newStartDate}T00:00:00`);
  const dates = durationOptions.map((days) => ({ days, date: addDaysISO(days, startFrom) }));
  return (
    <div>
      <label className="block text-navy-900 font-semibold mb-1">
        Berlaku sampai:
      </label>
      <div className="flex flex-wrap gap-2">
        {dates.map(({ days, date }) => (
          <button
            key={days}
            type="button"
            onClick={() => setNewEndDate(date)}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition ${
              newEndDate === date
                ? 'bg-sky-50 border-sky-500 text-sky-800'
                : 'bg-slate-50 border-slate-200 text-text-muted'
            }`}
          >
            {days} hari
          </button>
        ))}
      </div>
      <input
        type="date"
        min={newStartDate}
        value={newEndDate}
        onChange={(e) => setNewEndDate(e.target.value)}
        className="mt-2 w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-navy-900 focus:outline-none focus:border-sky-500 font-medium"
      />
      <p className="mt-1 text-[11px] text-text-muted">Dihitung dari tanggal mulai. Pengingat berhenti otomatis setelah tanggal ini.</p>
    </div>
  );
}
