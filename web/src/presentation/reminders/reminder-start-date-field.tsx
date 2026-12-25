import { localDateISO } from '@/domain/entities/reminder';
import type { useReminderForm } from './use-reminder-form';

type StartDateFieldProps = Pick<ReturnType<typeof useReminderForm>, 'newStartDate' | 'setNewStartDate'>;

/** Tanggal mulai pengingat; bawaan hari ini, boleh diubah (mis. "mulai besok" dari chat). */
export function ReminderStartDateField({ newStartDate, setNewStartDate }: StartDateFieldProps) {
  return (
    <div>
      <label htmlFor="reminder-start-date" className="block text-navy-900 font-semibold mb-1">
        Mulai tanggal:
      </label>
      <input
        id="reminder-start-date"
        type="date"
        min={localDateISO()}
        value={newStartDate}
        onChange={(e) => setNewStartDate(e.target.value)}
        className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-navy-900 focus:outline-none focus:border-sky-500 font-medium"
      />
    </div>
  );
}
