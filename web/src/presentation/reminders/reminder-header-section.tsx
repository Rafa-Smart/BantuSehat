'use client';

import { AndroidFeatureLockBanner } from '@/presentation/components/android-feature-lock-banner';
import { LockedFeatureTrigger } from '@/presentation/components/locked-feature-trigger';

interface ReminderHeaderSectionProps {
  webNotificationsEnabled: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
  onDownloadCalendar: () => void;
  onRequestNotifications: () => Promise<void>;
  onAdd: () => void;
}

export function ReminderHeaderSection({
  webNotificationsEnabled,
  notificationPermission,
  onDownloadCalendar,
  onRequestNotifications,
  onAdd,
}: ReminderHeaderSectionProps) {
  return (
    <>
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
        <button type="button" onClick={onDownloadCalendar} className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-sky-800 bg-sky-50 border border-sky-200 rounded-xl">
          Unduh Jadwal (.ics)
        </button>
        <button type="button" onClick={() => void onRequestNotifications()} disabled={webNotificationsEnabled || notificationPermission === 'unsupported'} className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-navy-900 rounded-xl disabled:opacity-60">
          {webNotificationsEnabled ? 'Web Push Aktif' : notificationPermission === 'unsupported' ? 'Notifikasi Tidak Didukung' : 'Aktifkan Web Push'}
        </button>
        <button
          type="button"
          onClick={onAdd}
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
    </>
  );
}
