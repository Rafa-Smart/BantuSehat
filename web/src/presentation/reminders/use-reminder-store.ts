'use client';

import { useEffect, useState } from 'react';
import type { PatientAdherenceLog, PatientReminder } from '@/domain/entities/reminder';
import {
  readAdherenceLogs,
  readPatientReminders,
  syncRemindersWithCloud,
  writeAdherenceLogs,
  writePatientReminders,
} from '@/composition/reminders';

export function useReminderStore() {
  const [reminders, setReminders] = useState<PatientReminder[]>([]);
  const [adherenceLogs, setAdherenceLogs] = useState<PatientAdherenceLog[]>([]);

  useEffect(() => {
    const refresh = () => setAdherenceLogs(readAdherenceLogs());
    window.addEventListener('healty:reminders-updated', refresh);
    return () => window.removeEventListener('healty:reminders-updated', refresh);
  }, []);

  // Tombol "Sudah diminum" di Telegram menulis ke cloud; tarik ulang tiap 30 dtk dan saat tab aktif lagi.
  useEffect(() => {
    const pull = () => {
      if (document.visibilityState !== 'visible') return;
      void syncRemindersWithCloud().then((cloudReminders) => {
        if (cloudReminders) setReminders(cloudReminders);
        setAdherenceLogs(readAdherenceLogs());
      });
    };
    const timer = window.setInterval(pull, 30000);
    document.addEventListener('visibilitychange', pull);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', pull);
    };
  }, []);

  // Load persisted reminders & logs on mount via data store
  useEffect(() => {
    let isCancelled = false;
    const timer = setTimeout(() => {
      if (isCancelled) return;
      const savedReminders = readPatientReminders();
      setReminders(savedReminders);
      const savedLogs = readAdherenceLogs();
      if (savedLogs.length > 0) {
        setAdherenceLogs(savedLogs);
      }
      void syncRemindersWithCloud().then((cloudReminders) => {
        if (!isCancelled && cloudReminders) setReminders(cloudReminders);
      });
    }, 0);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, []);

  const saveRemindersToStorage = (updated: PatientReminder[]) => {
    const timestamp = new Date().toISOString();
    const normalized = updated.map((item) => ({ ...item, updatedAtIso: timestamp }));
    setReminders(normalized);
    writePatientReminders(normalized);
    void syncRemindersWithCloud().then((cloudReminders) => {
      if (cloudReminders) setReminders(cloudReminders);
    });
  };

  const saveLogsToStorage = (updated: PatientAdherenceLog[]) => {
    setAdherenceLogs(updated);
    writeAdherenceLogs(updated);
  };

  return { reminders, adherenceLogs, setAdherenceLogs, saveRemindersToStorage, saveLogsToStorage };
}
