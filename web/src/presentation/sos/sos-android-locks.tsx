import { AndroidFeatureLockBanner } from '@/presentation/components/android-feature-lock-banner';
import { LockedFeatureTrigger } from '@/presentation/components/locked-feature-trigger';

export function SosAndroidLocks() {
  return (
    <>
        <AndroidFeatureLockBanner
          variant="companion"
          title="Tombol SOS Cepat & Akses Layar Kunci Khusus Android"
          description="Di aplikasi Android BantuSehat, Anda dapat menambahkan tombol SOS di layar notifikasi cepat agar panggilan 119 & kartu identitas darurat dapat dibuka seketika tanpa membuka browser."
          highlights={[
            'Tombol SOS sekali ketuk',
            'Tetap bisa dibuka meski belum masuk akun saat darurat',
            'Kartu identitas darurat tersimpan di perangkat',
          ]}
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <LockedFeatureTrigger
            title="Tombol SOS 119 di Layar Notifikasi Cepat"
            buttonLabel="Pasang Tombol"
            description="Menambahkan tombol darurat BantuSehat SOS 119 ke layar notifikasi cepat Android agar dapat diakses dalam satu usapan meski sebelum masuk akun."
            highlights={[
              'Terpasang langsung di sistem Android',
              'Tetap bisa dibuka meski belum masuk akun saat darurat',
            ]}
          />
          <LockedFeatureTrigger
            title="Brankas Identitas Darurat, Tersimpan Aman di Perangkat"
            buttonLabel="Buka Brankas"
            description="Menyimpan profil medis darurat (identitas, golongan darah, alergi) terenkripsi di perangkat Android untuk akses cepat tanpa koneksi internet."
            highlights={[
              'Data terenkripsi dan tersimpan hanya di perangkat Anda',
              'Bisa diakses tanpa internet dan langsung menelepon 119',
            ]}
          />
        </div>
    </>
  );
}
