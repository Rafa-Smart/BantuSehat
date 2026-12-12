'use client';

import { UiGlyph } from '../components/ui-glyph';
import type { useReminderForm } from './use-reminder-form';

interface AddReminderModalProps {
  form: ReminderForm;
  onClose: () => void;
}

type ReminderForm = ReturnType<typeof useReminderForm>;

function TimesField({ form }: { form: ReminderForm }) {
  const { newTime, setNewTime, newTimes, handleAddTimePill, handleRemoveTimePill } = form;
  return (
    <div>
      <label className="block text-navy-900 font-semibold mb-1">
        Jam Konsumsi Harian:
      </label>
      <div className="flex gap-2">
        <input
          type="time"
          value={newTime}
          onChange={(e) => setNewTime(e.target.value)}
          className="p-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-navy-900"
        />
        <button
          type="button"
          onClick={handleAddTimePill}
          className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-navy-900 font-bold rounded-xl transition"
        >
          + Tambah Jam
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5 mt-2">
        {newTimes.map((t, idx) => (
          <span
            key={idx}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 font-mono text-xs"
          >
            <span>{t}</span>
            <button
              type="button"
              onClick={() => handleRemoveTimePill(t)}
              className="text-sky-600 hover:text-sky-900 font-bold"
            >
              ✕
            </button>
          </span>
        ))}
      </div>
    </div>
  );
}

export function AddReminderModal({ form, onClose }: AddReminderModalProps) {
  const {
    newTitle,
    setNewTitle,
    newCategory,
    setNewCategory,
    newInstructions,
    setNewInstructions,
    handleCreateReminder,
  } = form;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-surface-pure rounded-3xl p-6 border border-sky-200 shadow-2xl space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-sky-100">
          <h3 className="text-base font-bold text-navy-900">
            Tambah Pengingat Baru
          </h3>
          <button
            type="button"
            onClick={() => onClose()}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-text-muted hover:text-navy-900"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleCreateReminder} className="space-y-3 text-xs">
          <div>
            <label className="block text-navy-900 font-semibold mb-1">
              Nama Obat / Tindakan Perawatan:
            </label>
            <input
              type="text"
              required
              placeholder="Misal: Amoxicillin 500mg atau Ganti Kassa Luka"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-navy-900 focus:outline-none focus:border-sky-500 font-medium"
            />
          </div>

          <div>
            <label className="block text-navy-900 font-semibold mb-1">
              Kategori Pengingat:
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setNewCategory('medication')}
                className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
                  newCategory === 'medication'
                    ? 'bg-sky-50 border-sky-500 text-sky-800'
                    : 'bg-slate-50 border-slate-200 text-text-muted'
                }`}
              >
                <span className="inline-flex items-center gap-1.5"><UiGlyph name="medicine" size={15} />Obat Rutin</span>
              </button>
              <button
                type="button"
                onClick={() => setNewCategory('wound_care')}
                className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
                  newCategory === 'wound_care'
                    ? 'bg-amber-50 border-amber-500 text-amber-800'
                    : 'bg-slate-50 border-slate-200 text-text-muted'
                }`}
              >
                <span className="inline-flex items-center gap-1.5"><UiGlyph name="bandage" size={15} />Rawat Luka</span>
              </button>
            </div>
          </div>

          <TimesField form={form} />

          <div>
            <label className="block text-navy-900 font-semibold mb-1">
              Instruksi / Dosis:
            </label>
            <input
              type="text"
              placeholder="Misal: 1 tablet setelah makan"
              value={newInstructions}
              onChange={(e) => setNewInstructions(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-navy-900 focus:outline-none focus:border-sky-500 font-medium"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-sky-100">
            <button
              type="button"
              onClick={() => onClose()}
              className="px-4 py-2 rounded-xl text-text-muted hover:text-navy-900 bg-slate-100 font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-white bg-sky-600 hover:bg-sky-700 font-bold"
            >
              Simpan Pengingat
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
