import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicDetailLayout } from '@/presentation/landing/public-detail-layout';
import { LegalHero } from '@/presentation/legal/legal-hero';
import { ANDROID_APK_URL, GITHUB_RELEASES_URL } from '@/composition/shell';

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

function AndroidGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor" aria-hidden="true">
      <path d="M17.6 9.5a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8m-11.2 0a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8M17.9 5.2l1.4-2.5a.3.3 0 0 0-.5-.3l-1.4 2.5A8.2 8.2 0 0 0 12 3.8c-1.7 0-3.2.5-4.4 1.1L6.2 2.4a.3.3 0 0 0-.5.3l1.4 2.5C4.8 6.5 3.3 8.6 3.1 11h17.8c-.2-2.4-1.7-4.5-3-5.8ZM3.1 12v6.5c0 .8.7 1.5 1.5 1.5H6v3a1.5 1.5 0 0 0 3 0v-3h6v3a1.5 1.5 0 0 0 3 0v-3h1.4c.8 0 1.5-.7 1.5-1.5V12H3.1Z" />
    </svg>
  );
}

export default function UnduhPage() {
  return (
    <PublicDetailLayout footer>
      <div className="mx-auto max-w-5xl space-y-8 sm:space-y-10">
        <LegalHero
          eyebrow="Aplikasi Android"
          title="Pasang BantuSehat di ponsel Anda"
          intro="Semua fitur web ditambah pengukur detak jantung lewat kamera dan kunci aplikasi. Unduh APK langsung dari GitHub Release lalu ikuti empat langkah di bawah."
        />

        <section aria-labelledby="unduh-title" className="rounded-[28px] border border-sky-100 bg-white p-6 shadow-[0_18px_55px_rgba(29,83,101,0.08)] sm:p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                <AndroidGlyph />
              </span>
              <div>
                <h2 id="unduh-title" className="text-xl font-extrabold tracking-tight text-navy-900">BantuSehat untuk Android</h2>
                <p className="mt-1 text-sm text-text-body">Berkas: BantuSehat.apk · Rilis terbaru di GitHub</p>
              </div>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row md:flex-col lg:flex-row">
              <a
                href={ANDROID_APK_URL}
                rel="noopener noreferrer"
                data-testid="download-apk"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-navy-900 px-6 py-3.5 text-sm font-bold text-white shadow-md transition-transform hover:-translate-y-0.5"
              >
                Unduh APK
                <span aria-hidden="true">↓</span>
              </a>
              <a
                href={GITHUB_RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-full bg-sky-50 px-6 py-3.5 text-sm font-bold text-sky-800 transition-colors hover:bg-sky-100"
              >
                Semua rilis
              </a>
            </div>
          </div>
          <dl className="mt-6 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2">
            {requirements.map(({ label, value }) => (
              <div key={label} className="flex gap-3 text-sm">
                <dt className="w-16 shrink-0 font-bold text-navy-800">{label}</dt>
                <dd className="text-text-body">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="langkah-title" className="space-y-4">
          <h2 id="langkah-title" className="text-2xl font-extrabold tracking-tight text-navy-900">Cara memasang</h2>
          <ol className="grid gap-4 sm:grid-cols-2">
            {steps.map((step, i) => (
              <li key={step.title} className="flex gap-4 rounded-3xl border border-slate-200/80 bg-white p-5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sm font-extrabold text-sky-800">{i + 1}</span>
                <div>
                  <h3 className="font-bold text-navy-900">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-text-body">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="keunggulan-title" className="space-y-4">
          <h2 id="keunggulan-title" className="text-2xl font-extrabold tracking-tight text-navy-900">Yang hanya ada di aplikasi</h2>
          <ul className="grid gap-4 sm:grid-cols-3">
            {perks.map((perk) => (
              <li key={perk.title} className="rounded-3xl bg-sky-50/70 p-5">
                <h3 className="font-bold text-navy-900">{perk.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-text-body">{perk.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <aside className="rounded-3xl border border-amber-200 bg-amber-50 p-5 text-sm leading-relaxed text-amber-900">
          <strong>Keamanan:</strong> unduh hanya dari tautan GitHub Release BantuSehat di halaman ini. Jangan memasang APK dari sumber lain. Aplikasi memberi panduan awal dan tidak menggantikan pemeriksaan dokter. Dalam keadaan darurat hubungi{' '}
          <Link href="/sos" className="font-bold underline">119</Link>.
        </aside>
      </div>
    </PublicDetailLayout>
  );
}
