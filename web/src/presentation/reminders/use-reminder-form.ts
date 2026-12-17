'use client';

import { useState, type FormEvent } from 'react';
import { localDateISO, type PatientReminder, type ReminderCategory } from '@/domain/entities/reminder';

interface ReminderFormInput {
  reminders: PatientReminder[];
  saveRemindersToStorage: (updated: PatientReminder[]) => void;
  closeModal: () => void;
  showToast: (message: string) => void;
}

/** Lama pengobatan default (hari) saat tanggal selesai belum dipilih. */
export const DEFAULT_REMINDER_DURATION_DAYS = 30;

export function addDaysISO(days: number, from: Date = new Date()): string {
  const next = new Date(from);
  next.setDate(next.getDate() + days);
  return localDateISO(next);
}

export interface ReminderPrefill {
  title: string;
  instructions?: string;
  /** Penjelasan singkat untuk pengguna, misalnya asal pengingat dari Radar. */
  note?: string;
}

/**
 * Keadaan formulir tambah pengingat. Jam minum wajib dipilih pengguna (tidak ada jam tebakan),
 * tanggal selesai default 30 hari dan bisa diubah. Isian tetap ada saat modal ditutup.
 */
export function useReminderForm({ reminders, saveRemindersToStorage, closeModal, showToast }: ReminderFormInput) {
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<ReminderCategory>('medication');
  const [newTime, setNewTime] = useState('08:00');
  const [newTimes, setNewTimes] = useState<string[]>([]);
  const [newInstructions, setNewInstructions] = useState('');
  const [newEndDate, setNewEndDate] = useState(() => addDaysISO(DEFAULT_REMINDER_DURATION_DAYS));
  const [formError, setFormError] = useState<string | null>(null);
  const [prefillNote, setPrefillNote] = useState<string | null>(null);

  const handleAddTimePill = () => {
    if (!newTime) return;
    if (!newTimes.includes(newTime)) setNewTimes([...newTimes, newTime].sort());
    setFormError(null);
  };

  const handleRemoveTimePill = (timeToRemove: string) => {
    setNewTimes(newTimes.filter((t) => t !== timeToRemove));
  };

  const resetForm = () => {
    setNewTitle('');
    setNewCategory('medication');
    setNewInstructions('');
    setNewTimes([]);
    setNewEndDate(addDaysISO(DEFAULT_REMINDER_DURATION_DAYS));
    setPrefillNote(null);
    setFormError(null);
  };

  const prefill = ({ title, instructions, note }: ReminderPrefill) => {
    resetForm();
    setNewTitle(title);
    setNewInstructions(instructions ?? '');
    setPrefillNote(note ?? null);
  };

  const handleCreateReminder = (e: FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) {
      setFormError('Isi nama obat atau tindakan perawatan.');
      return;
    }
    if (newTimes.length === 0) {
      setFormError('Pilih minimal satu jam minum, lalu tekan "+ Tambah Jam".');
      return;
    }
    const today = localDateISO();
    if (newEndDate < today) {
      setFormError('Tanggal selesai tidak boleh sebelum hari ini.');
      return;
    }

    const nowIso = new Date().toISOString();
    const newReminder: PatientReminder = {
      id: crypto.randomUUID(),
      title,
      type: newCategory,
      times: newTimes,
      startDate: today,
      endDate: newEndDate,
      instructions: newInstructions.trim() || undefined,
      enabled: true,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
      source: 'manual',
    };

    saveRemindersToStorage([newReminder, ...reminders]);
    closeModal();
    resetForm();
    showToast(`Pengingat "${title}" tersimpan: ${newTimes.join(', ')} setiap hari sampai ${newEndDate}.`);
  };

  return {
    newTitle,
    setNewTitle,
    newCategory,
    setNewCategory,
    newTime,
    setNewTime,
    newTimes,
    newInstructions,
    setNewInstructions,
    newEndDate,
    setNewEndDate,
    formError,
    prefillNote,
    prefill,
    handleAddTimePill,
    handleRemoveTimePill,
    handleCreateReminder,
  };
}
