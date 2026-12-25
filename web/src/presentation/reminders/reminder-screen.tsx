'use client';

import { useEffect, useState } from 'react';
import {
  todayDoseSlots,
  type ReminderCategory,
} from '@/domain/entities/reminder';
import { AddReminderModal } from './add-reminder-modal';
import { AdherenceAnalytics } from './adherence-analytics';
import { DoseSlotsSection } from './dose-slots-section';
import { downloadReminderCalendar } from './reminder-calendar-download';
import { ReminderCardGrid } from './reminder-card-grid';
import { ReminderFilters } from './reminder-filters';
import { ReminderAndroidOptions } from './reminder-android-options';
import { ReminderSyncBanner } from './reminder-sync-banner';
import { ReminderHeaderSection } from './reminder-header-section';
import { ReminderTabSwitcher, type ReminderTab } from './reminder-tab-switcher';
import { useReminderActions } from './use-reminder-actions';
import { useReminderForm } from './use-reminder-form';
import { useReminderStore } from './use-reminder-store';
import { useReminderToast } from './use-reminder-toast';
import { useWebPush } from './use-web-push';

export function ReminderScreen() {
  const [activeTab, setActiveTab] = useState<ReminderTab>('reminders');
  const [selectedCategory, setSelectedCategory] = useState<'all' | ReminderCategory>('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const { toastMessage, showToast } = useReminderToast();
  const { notificationPermission, webNotificationsEnabled, requestNotifications } = useWebPush(showToast);
  const { reminders, adherenceLogs, setAdherenceLogs, saveRemindersToStorage, saveLogsToStorage } = useReminderStore();
  const form = useReminderForm({
    reminders,
    saveRemindersToStorage,
    closeModal: () => setIsAddModalOpen(false),
    showToast,
  });
  // Dibuka dari Radar (/app/pengingat?title=...&dosage=...&from=radar): isi form dan buka modal.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const title = params.get('title');
    if (!title) return;
    const from = params.get('from');
    form.prefill({
      title,
      instructions: params.get('dosage') ?? undefined,
      note: from === 'radar'
        ? `Pengingat untuk ${title} dari Radar. Pilih jam minum dan tanggal selesai, lalu tekan Simpan. Pengingat akan dikirim ke perangkat ini dan Telegram jika aktif.`
        : undefined,
    });
    // Satu kali saat halaman dibuka dari URL Radar: sinkronisasi dengan query, bukan state turunan.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsAddModalOpen(true);
    window.history.replaceState(null, '', '/app/pengingat');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { handleToggleReminder, handleDeleteReminder, handleMarkTaken, handleMarkSkipped, handleCorrectDose } = useReminderActions({
    reminders,
    saveRemindersToStorage,
    saveLogsToStorage,
    setAdherenceLogs,
    showToast,
  });

  const visibleReminders = reminders.filter((reminder) => !reminder.deletedAtIso);
  const filteredReminders = visibleReminders.filter((r) => {
    if (selectedCategory === 'all') return true;
    return r.type === selectedCategory;
  });

  const doseSlots = todayDoseSlots(reminders, adherenceLogs);

  return (
    <div className="w-full space-y-6 text-left">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-5 right-5 z-50 bg-navy-900 text-white text-xs font-semibold px-4 py-2.5 rounded-2xl shadow-xl border border-sky-400 flex items-center gap-2 animate-fade-in"
        >
          <span>✓</span>
          <span>{toastMessage}</span>
        </div>
      )}

      <ReminderSyncBanner />

      <ReminderHeaderSection
        webNotificationsEnabled={webNotificationsEnabled}
        notificationPermission={notificationPermission}
        onDownloadCalendar={() => downloadReminderCalendar(reminders)}
        onRequestNotifications={requestNotifications}
        onAdd={() => setIsAddModalOpen(true)}
      />

      <ReminderTabSwitcher activeTab={activeTab} visibleCount={visibleReminders.length} onSelect={setActiveTab} />

      {/* Tab Content */}
      {activeTab === 'reminders' ? (
        <div className="space-y-4">
          <DoseSlotsSection doseSlots={doseSlots} onMarkTaken={handleMarkTaken} onMarkSkipped={handleMarkSkipped} onCorrect={handleCorrectDose} />
          <ReminderFilters
            selectedCategory={selectedCategory}
            visibleReminders={visibleReminders}
            onSelect={setSelectedCategory}
          />
          <ReminderCardGrid
            filteredReminders={filteredReminders}
            onToggle={handleToggleReminder}
            onDelete={handleDeleteReminder}
          />
        </div>
      ) : (
        /* Tab 1: Adherence Analytics */
        <AdherenceAnalytics reminders={visibleReminders} adherenceLogs={adherenceLogs} />
      )}

      <ReminderAndroidOptions />

      {/* Modal Form Tambah Pengingat Baru */}
      {isAddModalOpen && <AddReminderModal form={form} onClose={() => setIsAddModalOpen(false)} />}
    </div>
  );
}
