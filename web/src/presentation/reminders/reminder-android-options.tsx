import { AndroidFeatureLockBanner } from '../components/android-feature-lock-banner';
import { LockedFeatureTrigger } from '../components/locked-feature-trigger';

export function ReminderAndroidOptions() {
  return (
    <section className="space-y-3" aria-label="Fitur pengingat aplikasi Android">
      <AndroidFeatureLockBanner
        variant="companion"
        title="Alarm Obat Presisi & Widget Layar Utama Tersedia di Aplikasi Android"
        description="Untuk alarm obat otomatis yang tetap berbunyi saat layar terkunci serta widget jadwal langsung di Home Screen, install aplikasi BantuSehat Android. Di Web, Anda tetap dapat mengaktifkan notifikasi otomatis lewat Bot Telegram."
        highlights={[
          'Alarm presisi langsung dari sistem Android',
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
            'Terus diperbarui otomatis',
            'Tampil di layar utama HP Android',
            'Ketuk widget untuk langsung buka jadwal',
          ]}
        />
        <LockedFeatureTrigger
          title="Alarm Presisi Bawaan Android"
          buttonLabel="Aktifkan Alarm"
          description="Penjadwalan alarm presisi Android yang tetap berbunyi meski HP direstart atau browser ditutup."
          highlights={[
            'Tetap tepat waktu meski HP dalam mode hemat baterai',
            'Terjadwal ulang otomatis setelah HP restart',
            'Di Web, gunakan Web Push atau ekspor .ics',
          ]}
        />
      </div>
    </section>
  );
}
