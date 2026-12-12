'use client';

import { useState } from 'react';
import {
  computeAdherenceStats,
  todayDoseSlots,
  type ReminderCategory,
} from '@/domain/entities/reminder';
import { AddReminderModal } from './add-reminder-modal';
import { AdherenceAnalytics } from './adherence-analytics';
import { DoseSlotsSection } from './dose-slots-section';
import { downloadReminderCalendar } from './reminder-calendar-download';
import { ReminderCardGrid } from './reminder-card-grid';
import { ReminderFilters } from './reminder-filters';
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
  const { handleToggleReminder, handleDeleteReminder, handleMarkTaken, handleCorrectDose } = useReminderActions({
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

  const stats = computeAdherenceStats(adherenceLogs);
  const doseSlots = todayDoseSlots(reminders, adherenceLogs);

  return (
    <div className="w-full max-w-5xl mx-auto px-0 sm:px-4 md:px-6 py-4 md:py-8 pb-20 space-y-7 text-left">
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
          <DoseSlotsSection doseSlots={doseSlots} onMarkTaken={handleMarkTaken} onCorrect={handleCorrectDose} />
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
        <AdherenceAnalytics stats={stats} adherenceLogs={adherenceLogs} />
      )}

      {/* Modal Form Tambah Pengingat Baru */}
      {isAddModalOpen && <AddReminderModal form={form} onClose={() => setIsAddModalOpen(false)} />}
    </div>
  );
}
