'use client';

import { useState, type FormEvent } from 'react';
import { localDateISO, type PatientReminder, type ReminderCategory } from '@/domain/entities/reminder';

interface ReminderFormInput {
  reminders: PatientReminder[];
  saveRemindersToStorage: (updated: PatientReminder[]) => void;
  closeModal: () => void;
  showToast: (message: string) => void;
}

/** Keadaan formulir tambah pengingat; tetap hidup di layar walau modal ditutup (isian tidak hilang saat dibatalkan). */
export function useReminderForm({ reminders, saveRemindersToStorage, closeModal, showToast }: ReminderFormInput) {
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<ReminderCategory>('medication');
  const [newTime, setNewTime] = useState('08:00');
  const [newTimes, setNewTimes] = useState<string[]>(['08:00']);
  const [newInstructions, setNewInstructions] = useState('');

  const handleAddTimePill = () => {
    if (newTime && !newTimes.includes(newTime)) {
      setNewTimes([...newTimes, newTime].sort());
    }
  };

  const handleRemoveTimePill = (timeToRemove: string) => {
    setNewTimes(newTimes.filter((t) => t !== timeToRemove));
  };

  const handleCreateReminder = (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const newReminder: PatientReminder = {
      id: crypto.randomUUID(),
      title: newTitle.trim(),
      type: newCategory,
      times: newTimes.length > 0 ? newTimes : ['08:00'],
      startDate: localDateISO(),
      instructions: newInstructions.trim() || undefined,
      enabled: true,
      createdAtIso: new Date().toISOString(),
      updatedAtIso: new Date().toISOString(),
      source: 'manual',
    };

    const updated = [newReminder, ...reminders];
    saveRemindersToStorage(updated);
    closeModal();
    setNewTitle('');
    setNewInstructions('');
    setNewTimes(['08:00']);
    showToast('Pengingat baru berhasil dijadwalkan!');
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
    handleAddTimePill,
    handleRemoveTimePill,
    handleCreateReminder,
  };
}
