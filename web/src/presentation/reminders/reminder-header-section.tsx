'use client';

import { WorkspacePageHeader, workspaceHeaderAction, workspacePrimaryAction } from '../workspace/workspace-page-header';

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
      <WorkspacePageHeader
        title="Pengingat &amp; Alarm Medis"
        eyebrow="JADWAL TERAPI &amp; ALARM"
        description="Atur jadwal minum obat, perawatan luka, dan pemantauan terapi."
        actions={
          <>
            <button type="button" onClick={onDownloadCalendar} className={workspaceHeaderAction}>
              Unduh Jadwal (.ics)
            </button>
            <button
              type="button"
              onClick={() => void onRequestNotifications()}
              disabled={webNotificationsEnabled || notificationPermission === 'unsupported'}
              className={workspaceHeaderAction}
            >
              {webNotificationsEnabled ? 'Web Push Aktif' : notificationPermission === 'unsupported' ? 'Notifikasi Tidak Didukung' : 'Aktifkan Web Push'}
            </button>
            <button type="button" onClick={onAdd} className={workspacePrimaryAction}>
              <span aria-hidden="true">+</span>
              Tambah Pengingat
            </button>
          </>
        }
      />

      <p className="max-w-3xl rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
        Web Push dapat mengirim pengingat saat tab tertutup jika browser mendukungnya dan izin sudah diberikan.
      </p>

    </>
  );
}
