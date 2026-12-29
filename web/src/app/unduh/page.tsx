import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicDetailLayout } from '@/presentation/landing/public-detail-layout';
import { PageHero, PageKit, PageSection } from '@/presentation/landing/public-page-kit';
import { fetchAndroidDownloadLinks } from '@/composition/shell';

export const metadata: Metadata = {
  title: 'Unduh Aplikasi Android — BantuSehat',
  description:
    'Pasang aplikasi BantuSehat di Android: unduh APK dari GitHub Release, ikuti langkah pemasangan, dan buka fitur yang hanya ada di aplikasi seperti pengukur detak jantung lewat kamera.',
};

const requirements = [
  { label: 'Sistem', value: 'Android 8.0 (Oreo) atau lebih baru' },
  { label: 'Sumber', value: 'GitHub Release resmi BantuSehat' },
  { label: 'Format', value: 'APK (berkas pemasangan Android)' },
  { label: 'Biaya', value: 'Gratis' },
];

const steps = [
  { title: 'Unduh berkas APK', body: 'Ketuk tombol Unduh APK di atas. Berkas BantuSehat.apk akan tersimpan di folder Unduhan ponsel Anda.' },
  { title: 'Izinkan pemasangan', body: 'Buka berkas tersebut. Bila Android menanyakan, aktifkan “Izinkan dari sumber ini” untuk peramban yang Anda pakai. Pengaturan ini bisa dimatikan lagi setelah selesai.' },
  { title: 'Pasang aplikasi', body: 'Ketuk Pasang, tunggu beberapa detik, lalu ketuk Buka.' },
  { title: 'Masuk dan izinkan kamera', body: 'Masuk dengan akun yang sama seperti di web. Izinkan akses kamera agar pengukur detak jantung dan pemindai bisa dipakai. Kunci aplikasi (kata sandi atau sidik jari) bisa diatur di Pengaturan.' },
];

const perks = [
  { title: 'Detak jantung lewat kamera', body: 'Tempelkan jari ke kamera belakang dan lampu flash. Hanya tersedia di aplikasi.' },
  { title: 'Kunci aplikasi', body: 'Lindungi catatan kesehatan dengan kata sandi atau sidik jari.' },
  { title: 'Pemindai lengkap', body: 'Foto hasil lab, lesi kulit, dan luka langsung dari kamera ponsel.' },
];

export default async function UnduhPage() {
  const { apkUrl, releasesUrl } = await fetchAndroidDownloadLinks();
  return (
    <PublicDetailLayout frame={false}>
      <PageKit>
        <PageHero
          title="Pasang BantuSehat di ponsel Anda"
          intro="Semua fitur web ditambah pengukur detak jantung lewat kamera dan kunci aplikasi. Unduh APK langsung dari GitHub Release lalu ikuti empat langkah di bawah."
          art="peluk-hati"
          actions={
            <>
              {apkUrl ? (
                <a href={apkUrl} rel="noopener noreferrer" data-testid="download-apk" className="pk-btn pk-btn--primary">
                  Unduh APK <span aria-hidden="true">↓</span>
                </a>
              ) : (
                <span data-testid="download-apk-unavailable" className="pk-btn pk-btn--ghost">APK belum tersedia</span>
              )}
              {releasesUrl ? (
                <a href={releasesUrl} target="_blank" rel="noopener noreferrer" className="pk-btn pk-btn--ghost">
                  Semua rilis
                </a>
              ) : null}
            </>
          }
          extra={
            <ul className="pk-specs" aria-label="Spesifikasi">
              {requirements.map(({ label, value }) => (
                <li key={label}><b>{label}:</b> {value}</li>
              ))}
            </ul>
          }
        />

        <PageSection id="langkah-title" title="Cara memasang" kicker="Empat langkah, sekitar satu menit">
          <ol className="pk-steps">
            {steps.map((step) => (
              <li key={step.title}>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </PageSection>

        <PageSection id="keunggulan-title" title="Yang hanya ada di aplikasi" kicker="Lebih dari versi web">
          <ul className="pk-grid pk-grid--3" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {perks.map((perk) => (
              <li key={perk.title} className="pk-card pk-card--tint">
                <h3>{perk.title}</h3>
                <p>{perk.body}</p>
              </li>
            ))}
          </ul>
        </PageSection>

        <aside className="pk-callout">
          <strong>Keamanan:</strong> unduh hanya dari tautan GitHub Release BantuSehat di halaman ini. Jangan memasang APK dari sumber lain. Aplikasi memberi panduan awal dan tidak menggantikan pemeriksaan dokter. Dalam keadaan darurat hubungi{' '}
          <Link href="/sos">119</Link>.
        </aside>
      </PageKit>
    </PublicDetailLayout>
  );
}
