import { AndroidFeatureLockBanner } from '@/presentation/components/android-feature-lock-banner';
import { LockedFeatureTrigger } from '@/presentation/components/locked-feature-trigger';

export function SosAndroidLocks() {
  return (
    <>
        <AndroidFeatureLockBanner
          variant="companion"
          title="Quick Settings Tile SOS & Akses Layar Kunci Khusus Android"
          description="Di aplikasi Android BantuSehat, Anda dapat menambahkan tombol SOS ke panel Quick Settings agar panggilan 119 & kartu ICE dapat dibuka seketika tanpa membuka browser."
          highlights={[
            'Quick Settings Tile 1-Ketuk',
            'Bypass Layar Login saat Darurat',
            'Kartu ICE Tersimpan Lokal',
          ]}
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <LockedFeatureTrigger
            title="Quick Settings Tile SOS 119"
            buttonLabel="Pasang Tile"
            description="Menambahkan tombol darurat BantuSehat SOS 119 ke panel Quick Settings Android agar dapat diakses dalam satu usapan meski sebelum login."
            highlights={[
              'Integrasi Android TileService native',
              'Bypass layar login saat darurat',
            ]}
          />
          <LockedFeatureTrigger
            title="Brankas ICE Offline Terenkripsi (AndroidKeyStore)"
            buttonLabel="Buka Brankas"
            description="Menyimpan profil medis darurat (ICE) terenkripsi AES/GCM di perangkat Android untuk akses cepat tanpa koneksi internet."
            highlights={[
              'Enkripsi AndroidKeyStore AES/GCM',
              'Akses offline & dialer native tel:119',
            ]}
          />
        </div>
    </>
  );
}
