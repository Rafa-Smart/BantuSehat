'use client';

import { useState } from 'react';
import { AlarmIcon, CloseIcon } from '@/presentation/components/icons';

export interface ReminderData {
  title: string;
  type: 'medication' | 'wound_care';
  times: string[];
  startDate: string;
  endDate?: string;
  instructions?: string;
}

export interface ReminderSuggestionDialogProps {
  isOpen: boolean;
  title: string;
  type?: 'medication' | 'wound_care';
  instructions?: string;
  onClose: () => void;
  onSave: (data: ReminderData) => void;
}

export function ReminderSuggestionDialog({
  isOpen,
  title,
  type = 'medication',
  instructions,
  onClose,
  onSave,
}: ReminderSuggestionDialogProps) {
  const [reminderTitle, setReminderTitle] = useState(title);
  const [times, setTimes] = useState<string[]>(['08:00', '13:00', '19:00']);
  const [newTime, setNewTime] = useState('07:00');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [customInstructions, setCustomInstructions] = useState(instructions ?? '');

  if (!isOpen) return null;

  const handleAddTime = () => {
    if (newTime && !times.includes(newTime)) {
      setTimes([...times, newTime].sort());
    }
  };

  const handleRemoveTime = (t: string) => {
    setTimes(times.filter((item) => item !== t));
  };

  const handleSave = () => {
    if (!reminderTitle.trim()) return;
    onSave({
      title: reminderTitle.trim(),
      type,
      times: times.length > 0 ? times : ['08:00'],
      startDate: startDate || new Date().toISOString().slice(0, 10),
      endDate: endDate ? endDate : undefined,
      instructions: customInstructions.trim() ? customInstructions.trim() : undefined,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reminder-suggestion-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-xs transition-opacity"
    >
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-[#BAE6FD] p-5 shadow-2xl animate-in fade-in slide-in-from-bottom duration-200">
        <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-[#F0F9FF] text-[#0284C7]">
              <AlarmIcon size={18} />
            </div>
            <div>
              <h2 id="reminder-suggestion-title" className="text-base sm:text-lg font-bold text-[#1E293B]">
                Saran Pengingat
              </h2>
              <p className="text-xs text-[#64748B]">
                Jadwalkan konsumsi obat secara teratur
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-[#F1F5F9] text-[#64748B] transition-colors"
            aria-label="Tutup saran pengingat"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="py-4 space-y-4">
          <div>
            <label htmlFor="reminder-title-input" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Nama Obat / Pengingat
            </label>
            <input
              id="reminder-title-input"
              type="text"
              value={reminderTitle}
              onChange={(e) => setReminderTitle(e.target.value)}
              placeholder="Contoh: Parasetamol 500mg"
              className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-xs sm:text-sm text-[#0F172A] focus:outline-hidden focus:border-[#0284C7]"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#1E293B] mb-1">
              Jadwal Waktu Minum
            </span>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {times.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F0F9FF] border border-[#BAE6FD] text-xs font-semibold text-[#0369A1]"
                >
                  {t}
                  <button
                    type="button"
                    onClick={() => handleRemoveTime(t)}
                    className="hover:text-[#EF4444] transition-colors"
                    aria-label={`Hapus jam ${t}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="time"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-xs text-[#0F172A]"
              />
              <button
                type="button"
                onClick={handleAddTime}
                className="px-3 py-1.5 rounded-lg bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0369A1] text-xs font-semibold transition-colors"
              >
                + Tambah Jam
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="start-date-input" className="block text-xs font-semibold text-[#1E293B] mb-1">
                Mulai
              </label>
              <input
                id="start-date-input"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-xs text-[#0F172A]"
              />
            </div>
            <div>
              <label htmlFor="end-date-input" className="block text-xs font-semibold text-[#1E293B] mb-1">
                Sampai (Opsional)
              </label>
              <input
                id="end-date-input"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-xs text-[#0F172A]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="instructions-input" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Petunjuk Penggunaan
            </label>
            <input
              id="instructions-input"
              type="text"
              value={customInstructions}
              onChange={(e) => setCustomInstructions(e.target.value)}
              placeholder="Contoh: Sesudah makan"
              className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-xs sm:text-sm text-[#0F172A] focus:outline-hidden focus:border-[#0284C7]"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 px-4 rounded-xl border border-[#CBD5E1] text-[#64748B] hover:bg-[#F8FAFC] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 py-2.5 px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] active:scale-[0.99] text-white text-xs sm:text-sm font-bold transition-all shadow-xs cursor-pointer"
          >
            Simpan Pengingat
          </button>
        </div>
      </div>
    </div>
  );
}
