'use client';

import { useState, useEffect } from 'react';
import { AndroidFeatureLockBanner } from '@/presentation/components/android-feature-lock-banner';
import { LockedFeatureTrigger } from '@/presentation/components/locked-feature-trigger';
import { UiGlyph } from '../components/ui-glyph';
import {
  computeAdherenceStats,
  localDateISO,
  todayDoseSlots,
  type PatientAdherenceLog,
  type PatientReminder,
  type ReminderCategory,
} from '@/domain/entities/reminder';
import {
  readAdherenceLogs,
  readPatientReminders,
  writeAdherenceLogs,
  writePatientReminders,
} from '@/data/reminders/local-reminder-store';
import { syncRemindersWithCloud, updateCloudDoseState } from '@/data/reminders/reminder-cloud-sync';
import { getWebNotificationStatus, setWebNotificationsEnabled } from '@/data/notifications/web-push-client';

export function ReminderScreen() {
  const [activeTab, setActiveTab] = useState<'reminders' | 'analytics'>('reminders');
  const [selectedCategory, setSelectedCategory] = useState<'all' | ReminderCategory>('all');
  const [reminders, setReminders] = useState<PatientReminder[]>([]);
  const [adherenceLogs, setAdherenceLogs] = useState<PatientAdherenceLog[]>([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>('unsupported');
  const [webNotificationsEnabled, setWebNotificationsEnabledState] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      if (typeof Notification !== 'undefined') setNotificationPermission(Notification.permission);
    });
  }, []);

  useEffect(() => {
    void getWebNotificationStatus().then((status) => setWebNotificationsEnabledState(status.web_enabled && Boolean(status.this_browser_subscribed))).catch(() => {});
  }, []);

  useEffect(() => {
    const refresh = () => setAdherenceLogs(readAdherenceLogs());
    window.addEventListener('healty:reminders-updated', refresh);
    return () => window.removeEventListener('healty:reminders-updated', refresh);
  }, []);

  const requestNotifications = async () => {
    try {
      const status = await getWebNotificationStatus();
      const updated = await setWebNotificationsEnabled(true, status.vapid_public_key);
      setWebNotificationsEnabledState(updated.web_enabled && Boolean(updated.this_browser_subscribed));
      setNotificationPermission(Notification.permission);
      showToast('Notifikasi web push aktif pada browser ini.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Browser tidak dapat mengaktifkan notifikasi.');
    }
  };

  const downloadCalendar = () => {
    const escape = (value: string) => value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
    const events = reminders.filter((r) => r.enabled).flatMap((reminder) => reminder.times.map((time) => {
      const [year, month, day] = reminder.startDate.split('-').map(Number);
      const [hour, minute] = time.split(':').map(Number);
      const start = new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1, hour ?? 8, minute ?? 0);
      const end = new Date(start.getTime() + 15 * 60_000);
      const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
      return `BEGIN:VEVENT\r\nUID:${reminder.id}-${time}@healty\r\nDTSTAMP:${stamp(new Date())}\r\nDTSTART:${stamp(start)}\r\nDTEND:${stamp(end)}\r\nRRULE:FREQ=DAILY${reminder.endDate ? `;UNTIL=${reminder.endDate.replace(/-/g, '')}T235959Z` : ''}\r\nSUMMARY:${escape(reminder.title)}\r\nDESCRIPTION:${escape(reminder.instructions || 'Pengingat dari BantuSehat')}\r\nEND:VEVENT`;
    }));
    const blob = new Blob([`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//BantuSehat//Reminders//ID\r\n${events.join('\r\n')}\r\nEND:VCALENDAR\r\n`], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'healty-pengingat.ics'; anchor.click(); URL.revokeObjectURL(url);
  };

  // New Reminder Form State
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<ReminderCategory>('medication');
  const [newTime, setNewTime] = useState('08:00');
  const [newTimes, setNewTimes] = useState<string[]>(['08:00']);
  const [newInstructions, setNewInstructions] = useState('');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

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

  const handleToggleReminder = (id: string) => {
    const updated = reminders.map((r) =>
      r.id === id ? { ...r, enabled: !r.enabled, deletedAtIso: undefined } : r,
    );
    saveRemindersToStorage(updated);
  };

  const handleDeleteReminder = (id: string) => {
    const updated = reminders.map((r) => r.id === id ? { ...r, enabled: false, deletedAtIso: new Date().toISOString() } : r);
    saveRemindersToStorage(updated);
    showToast('Pengingat telah dihapus.');
  };

  const handleMarkTaken = async (reminder: PatientReminder, scheduledTime: string) => {
    const now = new Date();
    const actionDateIso = localDateISO(now);
    const existing = readAdherenceLogs();
    if (existing.some((log) => log.reminderId === reminder.id && log.actionDateIso === actionDateIso && log.scheduledTime === scheduledTime && log.status === 'taken')) {
      showToast('Dosis pada jadwal ini sudah dicatat hari ini.');
      return;
    }
    const actionTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    if (reminder.type === 'medication') {
      try {
        await syncRemindersWithCloud();
        await updateCloudDoseState(reminder.id, actionDateIso, scheduledTime, 'confirm');
        setAdherenceLogs(readAdherenceLogs());
        showToast('Dosis berhasil dicatat. Pengingat lanjutan berhenti.');
      } catch (error) {
        showToast(error instanceof Error ? error.message : 'Dosis gagal dicatat.');
      }
      return;
    }

    const newLog: PatientAdherenceLog = {
      id: crypto.randomUUID(),
      reminderId: reminder.id,
      reminderTitle: reminder.title,
      actionDateIso,
      actionTime,
      scheduledTime,
      status: 'taken',
    };

    const updated = [newLog, ...existing];
    saveLogsToStorage(updated);
    void syncRemindersWithCloud();
    showToast(`Berhasil dicatat: "${reminder.title}" selesai dijalankan!`);
  };

  const handleCorrectDose = async (reminder: PatientReminder, scheduledTime: string) => {
    try {
      if (reminder.type === 'medication') {
        await updateCloudDoseState(reminder.id, localDateISO(), scheduledTime, 'correct');
      } else {
        writeAdherenceLogs(readAdherenceLogs().filter((log) =>
          !(log.reminderId === reminder.id && log.actionDateIso === localDateISO() && log.scheduledTime === scheduledTime),
        ));
      }
      setAdherenceLogs(readAdherenceLogs());
      showToast('Catatan dosis dikoreksi. Jadwal kembali belum dikonfirmasi.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Koreksi dosis gagal disimpan.');
    }
  };

  const handleAddTimePill = () => {
    if (newTime && !newTimes.includes(newTime)) {
      setNewTimes([...newTimes, newTime].sort());
    }
  };

  const handleRemoveTimePill = (timeToRemove: string) => {
    setNewTimes(newTimes.filter((t) => t !== timeToRemove));
  };

  const handleCreateReminder = (e: React.FormEvent) => {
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
    setIsAddModalOpen(false);
    setNewTitle('');
    setNewInstructions('');
    setNewTimes(['08:00']);
    showToast('Pengingat baru berhasil dijadwalkan!');
  };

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

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-xs font-bold text-sky-600 select-none">⏰</span>
            <span className="text-[11px] font-bold tracking-wider text-text-muted uppercase">
              JADWAL TERAPI &amp; ALARM
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900 tracking-tight">
            Pengingat &amp; Alarm Medis
          </h1>
          <p className="text-xs sm:text-sm text-text-muted mt-1">
            Disiplin jadwal konsumsi obat, perawatan luka steril, dan pemantauan kepatuhan terapi.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
        <button type="button" onClick={downloadCalendar} className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-sky-800 bg-sky-50 border border-sky-200 rounded-xl">
          Unduh Jadwal (.ics)
        </button>
        <button type="button" onClick={() => void requestNotifications()} disabled={webNotificationsEnabled || notificationPermission === 'unsupported'} className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-navy-900 rounded-xl disabled:opacity-60">
          {webNotificationsEnabled ? 'Web Push Aktif' : notificationPermission === 'unsupported' ? 'Notifikasi Tidak Didukung' : 'Aktifkan Web Push'}
        </button>
        <button
          type="button"
          onClick={() => setIsAddModalOpen(true)}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl active:scale-95 transition shadow-xs cursor-pointer"
        >
          <span className="text-sm leading-none font-bold">+</span>
          <span>Tambah Pengingat</span>
        </button>
        </div>
      </div>

      <p className="max-w-3xl rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
        Web push dapat mengirim pengingat saat tab BantuSehat tertutup pada browser dan perangkat yang mendukung serta telah memberi izin. Unduh jadwal (.ics) jika Anda juga ingin menambahkannya ke kalender perangkat.
      </p>

      <AndroidFeatureLockBanner
        variant="companion"
        title="Alarm Obat Presisi & Widget Layar Utama Tersedia di Aplikasi Android"
        description="Untuk alarm obat otomatis yang tetap berbunyi saat layar terkunci serta widget jadwal langsung di Home Screen, install aplikasi BantuSehat Android. Di Web, Anda tetap dapat mengaktifkan notifikasi otomatis lewat Bot Telegram."
        highlights={[
          'Exact Alarm Native (AlarmManager)',
          'Widget Layar Utama Android',
          'Sinkronisasi Jadwal Otomatis',
        ]}
        secondaryAction={{
          label: 'Aktifkan Pengingat Telegram',
          href: '/app/pengaturan',
        }}
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <LockedFeatureTrigger
          title="Widget Layar Utama Android"
          buttonLabel="Buka Widget"
          description="Menampilkan jadwal minum obat & rawat luka berikutnya langsung di Home Screen Android tanpa membuka aplikasi."
          highlights={[
            'Update otomatis via AppWidgetProvider',
            'Tampil di layar utama HP Android',
            'Ketuk widget untuk langsung buka jadwal',
          ]}
        />
        <LockedFeatureTrigger
          title="Alarm Presisi Native (AlarmManager)"
          buttonLabel="Aktifkan Alarm"
          description="Penjadwalan exact alarm Android yang tetap berbunyi meski HP direstart atau browser ditutup."
          highlights={[
            'Exact Alarm Android (setExactAndAllowWhileIdle)',
            'Reschedule otomatis setelah HP restart',
            'Di Web, gunakan Web Push atau ekspor .ics',
          ]}
        />
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex items-center gap-1 p-1 bg-surface-pure border border-sky-200 rounded-2xl w-fit text-xs font-bold shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('reminders')}
          className={`px-4 py-2 rounded-xl transition ${
            activeTab === 'reminders'
              ? 'bg-sky-600 text-white shadow-xs'
              : 'text-text-muted hover:text-navy-900'
          }`}
        >
          Jadwal Pengingat ({visibleReminders.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('analytics')}
          className={`px-4 py-2 rounded-xl transition ${
            activeTab === 'analytics'
              ? 'bg-sky-600 text-white shadow-xs'
              : 'text-text-muted hover:text-navy-900'
          }`}
        >
          Statistik Kepatuhan
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'reminders' ? (
        <div className="space-y-4">
          <section className="rounded-2xl border border-sky-200 bg-white p-4" aria-label="Dosis hari ini">
            <h2 className="text-sm font-bold text-navy-900">Obat dan perawatan hari ini</h2>
            <p className="text-xs text-slate-600">{doseSlots.filter((slot) => slot.status === 'taken').length} dari {doseSlots.length} jadwal dikonfirmasi</p>
            <div className="mt-3 space-y-2">
              {doseSlots.map(({ reminder, time, status }) => (
                <div key={`${reminder.id}-${time}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs">
                  <div><strong>{time} · {reminder.title}</strong><p>{reminder.instructions || 'Ikuti instruksi tenaga kesehatan.'}</p><p>{status === 'taken' ? 'Sudah dilakukan' : status === 'overdue' ? 'Belum dikonfirmasi · lewat 2 jam' : status === 'due' ? 'Belum dikonfirmasi' : 'Akan datang'}</p></div>
                  {status !== 'taken' ? <button type="button" onClick={() => void handleMarkTaken(reminder, time)} className="rounded-lg bg-emerald-600 px-3 py-2 font-bold text-white">{reminder.type === 'medication' ? 'Sudah diminum' : 'Sudah selesai'}</button> : <button type="button" onClick={() => void handleCorrectDose(reminder, time)} className="rounded-lg border border-slate-300 px-3 py-2 font-bold text-slate-700">Koreksi</button>}
                </div>
              ))}
            </div>
          </section>
          {/* Category Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                selectedCategory === 'all'
                  ? 'bg-navy-900 text-white shadow-xs'
                  : 'bg-surface-pure text-text-muted border border-slate-200 hover:text-navy-900'
              }`}
            >
              Semua ({visibleReminders.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedCategory('medication')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                selectedCategory === 'medication'
                  ? 'bg-navy-900 text-white shadow-xs'
                  : 'bg-surface-pure text-text-muted border border-slate-200 hover:text-navy-900'
              }`}
            >
              Obat ({visibleReminders.filter((r) => r.type === 'medication').length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedCategory('wound_care')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                selectedCategory === 'wound_care'
                  ? 'bg-navy-900 text-white shadow-xs'
                  : 'bg-surface-pure text-text-muted border border-slate-200 hover:text-navy-900'
              }`}
            >
              Rawat Luka ({visibleReminders.filter((r) => r.type === 'wound_care').length})
            </button>
          </div>

          {/* Reminder Cards Grid */}
          {filteredReminders.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredReminders.map((rem) => {
                const isMed = rem.type === 'medication';
                return (
                  <div
                    key={rem.id}
                    className={`p-5 rounded-2xl border transition shadow-xs flex flex-col justify-between gap-4 ${
                      rem.enabled
                        ? 'bg-surface-pure border-sky-200'
                        : 'bg-slate-50/70 border-slate-200 opacity-60'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2">
                          <UiGlyph name={isMed ? 'medicine' : 'bandage'} size={18} />
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider ${
                              isMed
                                ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {isMed ? 'Obat Rutin' : 'Rawat Luka'}
                          </span>
                        </div>

                        {/* Toggle Active Switch */}
                        <label className="inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={rem.enabled}
                            onChange={() => handleToggleReminder(rem.id)}
                            className="sr-only peer"
                          />
                          <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-sky-600 relative" />
                        </label>
                      </div>

                      <h3 className="text-base font-bold text-navy-900 leading-snug">
                        {rem.title}
                      </h3>

                      {rem.instructions && (
                        <p className="text-xs text-text-muted mt-1 leading-relaxed">
                          {rem.instructions}
                        </p>
                      )}

                      {/* Scheduled Times */}
                      <div className="flex flex-wrap items-center gap-1.5 mt-3">
                        <span className="text-[11px] font-medium text-text-muted">Waktu:</span>
                        {rem.times.map((t, tIdx) => (
                          <span
                            key={tIdx}
                            className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 text-navy-900 border border-slate-200"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleDeleteReminder(rem.id)}
                        className="text-xs text-rose-600 hover:text-rose-800 font-semibold p-1"
                      >
                        Hapus
                      </button>

                      <span className="text-xs text-slate-600">Catat tiap jadwal pada daftar hari ini</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-12 text-center bg-surface-pure border border-sky-200 rounded-3xl shadow-xs">
              <UiGlyph name="calendar" size={30} className="mx-auto text-sky-700" />
              <h3 className="text-sm font-bold text-navy-900 mt-2">
                Belum ada pengingat pada kategori ini
              </h3>
              <p className="text-xs text-text-muted mt-1">
                Jadwalkan pengingat minum obat atau perawatan luka agar terapi berjalan teratur.
              </p>
            </div>
          )}
        </div>
      ) : (
        /* Tab 1: Adherence Analytics */
        <div className="space-y-6">
          {/* Summary Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-surface-pure border border-sky-200 shadow-xs">
              <div className="text-[11px] font-bold text-sky-600 uppercase tracking-wider">
                Kepatuhan Terapi
              </div>
              <div className="text-3xl font-extrabold text-navy-900 mt-1">
                {stats.totalLogs > 0 ? `${stats.percentage}%` : '—'}
              </div>
              <p className="text-xs text-text-muted mt-0.5">{stats.totalLogs > 0 ? 'Berdasarkan konfirmasi minum obat' : 'Belum ada aktivitas yang dicatat'}</p>
            </div>

            <div className="p-5 rounded-2xl bg-surface-pure border border-emerald-200 shadow-xs">
              <div className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">
                Streak Disiplin
              </div>
              <div className="text-3xl font-extrabold text-emerald-700 mt-1">
                {stats.streak} Hari
              </div>
              <p className="text-xs text-text-muted mt-0.5">Hari berturut-turut tanpa terlewat</p>
            </div>

            <div className="p-5 rounded-2xl bg-surface-pure border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Total Selesai Dilakukan
              </div>
              <div className="text-3xl font-extrabold text-navy-900 mt-1">
                {stats.takenCount} kali
              </div>
              <p className="text-xs text-text-muted mt-0.5">Tercatat dalam riwayat kesehatan</p>
            </div>
          </div>

          {/* Activity Log */}
          <div className="p-5 bg-surface-pure border border-sky-200 rounded-2xl shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-navy-900">
              Riwayat Kepatuhan Terbaru
            </h2>
            {adherenceLogs.length > 0 ? (
              <div className="divide-y divide-slate-100 text-xs">
                {adherenceLogs.slice(0, 10).map((log) => (
                  <div key={log.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs">
                        ✓
                      </span>
                      <div>
                        <div className="font-bold text-navy-900">{log.reminderTitle}</div>
                        <div className="text-[11px] text-text-muted">Telah dikonfirmasi diminum/dirawat</div>
                      </div>
                    </div>
                    <div className="text-right text-[11px] font-mono text-text-muted">
                      <div>{log.actionDateIso}</div>
                      <div>{log.actionTime} WIB</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-text-muted py-4 text-center">
                Belum ada aktivitas konfirmasi kepatuhan yang tercatat.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Modal Form Tambah Pengingat Baru */}
      {isAddModalOpen && (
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
                onClick={() => setIsAddModalOpen(false)}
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
                  onClick={() => setIsAddModalOpen(false)}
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
      )}
    </div>
  );
}
