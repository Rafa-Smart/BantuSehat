'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BinoMascot, type BinoPose } from '../components/bino-mascot';
import { FrostedGlassCard } from '../components/frosted-glass-card';

export interface OnboardingStep {
  id: string;
  stepLabel: string;
  title: string;
  subtitle: string;
  description: string;
  pose: BinoPose;
  accentClass: string;
  badgeClass: string;
  highlights: string[];
}

export const BINO_ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: 'welcome',
    stepLabel: '01 / Kenalan',
    title: 'Halo, aku Bino!',
    subtitle: 'Pendamping Kesehatan Awal',
    description:
      'Bino membantumu memahami keluhan sejak dini, menyiapkan informasi penting sebelum ke dokter, dan mendampingi perawatan harian.',
    pose: 'waving',
    accentClass: 'from-sky-100/90 via-white to-cyan-50/80',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
    highlights: [
      'Bahasa ramah, jelas, dan mudah dipahami',
      'Berbasis panduan klinis Kemenkes RI & KMK 1186',
      'Tersedia di Web & Aplikasi Android',
    ],
  },
  {
    id: 'triage',
    stepLabel: '02 / Triase & Skrining',
    title: 'Ceritakan Keluhanmu',
    subtitle: 'Dokter AI & Skrining Mandiri',
    description:
      'Lakukan skrining mandiri risiko penyakit prioritas atau langsung konsultasi keluhan. Konteks hasil skrining otomatis terbawa ke Chat AI.',
    pose: 'doctor',
    accentClass: 'from-emerald-100/80 via-white to-teal-50/70',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    highlights: [
      'Deteksi dini tanda bahaya (Red Flag)',
      'Saran langkah lanjutan kontekstual',
      'Riwayat skrining tersimpan rapi',
    ],
  },
  {
    id: 'scanner',
    stepLabel: '03 / Pindai Cerdas',
    title: 'Baca Lab, Kulit & Luka',
    subtitle: 'Scanner 3-in-1 + PPG Android',
    description:
      'Unggah hasil laboratorium (LOINC), foto lesi kulit, atau foto luka untuk ringkasan awal. Untuk cek detak jantung via kamera + flash, gunakan aplikasi Android.',
    pose: 'lab',
    accentClass: 'from-rose-100/70 via-white to-orange-50/70',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    highlights: [
      'Normalisasi otomatis parameter lab LOINC',
      'Observasi visual kulit & perawatan luka',
      'Contact PPG Detak Jantung di Android',
    ],
  },
  {
    id: 'radar',
    stepLabel: '04 / Faskes & Darurat',
    title: 'Siap Saat Dibutuhkan',
    subtitle: 'Radar Faskes, SOAP RME & 119',
    description:
      'Temukan puskesmas, rumah sakit, atau apotek terdekat, buat ringkasan medis SOAP untuk dokter, dan akses panduan darurat 119 tanpa login.',
    pose: 'search',
    accentClass: 'from-amber-100/80 via-white to-yellow-50/70',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
    highlights: [
      'Peta faskes & informasi obat BPOM',
      'Ekspor lembar SOAP RME Permenkes 24/2022',
      'Tombol Darurat SOS 119 selalu terbuka',
    ],
  },
  {
    id: 'privacy',
    stepLabel: '05 / Privasi & Aman',
    title: 'Data Aman & Terkendali',
    subtitle: 'Kepatuhan UU PDP No. 27/2022',
    description:
      'Seluruh rekam medis dan konsultasi terenkripsi dengan isolasi multi-akun keluarga. Teknologi membantu langkah awal, tenaga medis tetap utama.',
    pose: 'clipboard',
    accentClass: 'from-indigo-100/80 via-white to-sky-50/80',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    highlights: [
      'Beralih akun keluarga tanpa bocor data',
      'Hak unduh salinan & hapus akun permanen',
      'Bukan pengganti diagnosis dokter',
    ],
  },
];

const ONBOARDING_STORAGE_KEY = 'bantusehat_onboarding_seen_v1';

export function BinoOnboardingExperience() {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = BINO_ONBOARDING_STEPS[activeIndex] ?? BINO_ONBOARDING_STEPS[0]!;
  const isLast = activeIndex === BINO_ONBOARDING_STEPS.length - 1;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        setActiveIndex((prev) =>
          Math.min(BINO_ONBOARDING_STEPS.length - 1, prev + 1),
        );
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        setActiveIndex((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const markSeen = () => {
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors in private browsing.
    }
  };

  return (
    <div className="min-h-dvh w-full">
      {/* =====================================================================
          DESKTOP LAYOUT (lg+): Split-Screen Editorial Interactive Showcase
          Deliberately distinct from Mobile Web & Android Native Swipe
         ===================================================================== */}
      <div
        data-testid="onboarding-desktop"
        className="hidden lg:grid lg:min-h-dvh lg:grid-cols-12 lg:items-stretch"
      >
        {/* Left Column: Interactive Bino Stage */}
        <section
          className={`relative col-span-6 xl:col-span-7 flex flex-col justify-between bg-gradient-to-br ${current.accentClass} p-12 xl:p-16 border-r border-sky-200/70 transition-colors duration-500`}
        >
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-navy-900 font-extrabold text-lg tracking-tight"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-800 text-white text-sm font-black">
                BS
              </span>
              <span>BantuSehat</span>
            </Link>
            <span
              className={`rounded-full border px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider ${current.badgeClass}`}
            >
              {current.stepLabel}
            </span>
          </div>

          {/* Center Mascot Stage with Ambient Pulse SVG */}
          <div className="relative my-auto flex flex-col items-center justify-center py-8">
            <div
              className="pointer-events-none absolute h-[360px] w-[360px] rounded-full border-2 border-sky-400/25 animate-ping"
              style={{ animationDuration: '3.2s' }}
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute h-[300px] w-[300px] rounded-full bg-white/75 blur-xl"
              aria-hidden="true"
            />
            <BinoMascot
              pose={current.pose}
              alt={`Karakter Bino: ${current.title}`}
              preload
              className="relative z-10 h-[330px] xl:h-[380px] w-auto drop-shadow-[0_24px_26px_rgba(15,52,72,0.14)] transition-all duration-500"
              sizes="380px"
            />
            <div className="relative z-10 mt-6 rounded-2xl border border-white/80 bg-white/85 px-6 py-3 backdrop-blur-md shadow-sm text-center">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-sky-700">
                {current.subtitle}
              </p>
              <p className="mt-1 text-xs text-text-muted">
                Gunakan klik langkah di samping atau tombol panah keyboard ← / →
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-text-muted">
            <span>BantuSehat MediCore AI — Panduan Awal Klinis</span>
            <Link
              href="/sos"
              className="font-bold text-rose-600 hover:underline"
            >
              Darurat Medis? Akses SOS 119 →
            </Link>
          </div>
        </section>

        {/* Right Column: Editorial Story + Interactive Vertical Stepper */}
        <section className="col-span-6 xl:col-span-5 flex flex-col justify-between bg-white/90 p-10 xl:p-14 backdrop-blur-md">
          <div className="flex items-center justify-end gap-3">
            <Link
              href="/masuk"
              onClick={markSeen}
              className="rounded-xl px-4 py-2 text-xs font-bold text-navy-700 hover:bg-sky-50 transition-colors"
            >
              Lewati &amp; Masuk
            </Link>
            <Link
              href="/daftar"
              onClick={markSeen}
              className="rounded-xl bg-navy-800 px-4 py-2 text-xs font-bold text-white hover:bg-navy-700 transition-colors"
            >
              Daftar Akun
            </Link>
          </div>

          <div className="my-auto space-y-6">
            <div>
              <h1 className="text-3xl xl:text-4xl font-extrabold text-navy-900 tracking-tight leading-tight">
                {current.title}
              </h1>
              <p className="mt-3 text-sm xl:text-base text-text-body leading-relaxed">
                {current.description}
              </p>
            </div>

            <ul className="space-y-2.5">
              {current.highlights.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-2.5 text-sm font-semibold text-navy-800"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700 text-xs font-black">
                    ✓
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            {/* Interactive Stepper */}
            <div className="space-y-2 pt-2" role="tablist" aria-label="Tahap perkenalan Bino">
              {BINO_ONBOARDING_STEPS.map((step, idx) => {
                const selected = idx === activeIndex;
                return (
                  <button
                    key={step.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveIndex(idx)}
                    className={`w-full flex items-center justify-between rounded-2xl border px-4 py-3 text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-navy-800 bg-sky-50/90 shadow-xs'
                        : 'border-slate-200/80 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-sky-700">
                        {step.stepLabel}
                      </p>
                      <p className="text-sm font-bold text-navy-900">
                        {step.title}
                      </p>
                    </div>
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        selected ? 'bg-navy-800' : 'bg-slate-200'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              disabled={activeIndex === 0}
              onClick={() => setActiveIndex((prev) => Math.max(0, prev - 1))}
              className="rounded-2xl border border-slate-200 px-4 py-3 text-xs font-bold text-navy-800 disabled:opacity-40 cursor-pointer"
            >
              ← Sebelumnya
            </button>

            {isLast ? (
              <Link
                href="/masuk"
                onClick={markSeen}
                className="flex-1 text-center rounded-2xl bg-navy-800 px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-navy-700 transition-colors"
              >
                Mulai &amp; Masuk ke BantuSehat
              </Link>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((prev) =>
                    Math.min(BINO_ONBOARDING_STEPS.length - 1, prev + 1),
                  )
                }
                className="flex-1 rounded-2xl bg-navy-800 px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-navy-700 transition-colors cursor-pointer"
              >
                Langkah Berikutnya →
              </button>
            )}
          </div>
        </section>
      </div>

      {/* =====================================================================
          MOBILE WEB LAYOUT (< lg): Compact Vertical Web Flow
          Distinct from both Desktop Split-Screen and Android Native PageView
         ===================================================================== */}
      <div
        data-testid="onboarding-mobile-web"
        className="flex min-h-dvh flex-col justify-between lg:hidden"
      >
        {/* Sticky Compact Mobile Web Topbar */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-sky-100/80 bg-white/85 px-4 py-3 backdrop-blur-md">
          <Link href="/" className="flex items-center gap-2 font-extrabold text-navy-900 text-sm">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-navy-800 text-white text-xs font-black">
              BS
            </span>
            <span>BantuSehat Web</span>
          </Link>
          <Link
            href="/masuk"
            onClick={markSeen}
            className="text-xs font-bold text-sky-700 hover:underline"
          >
            Lewati
          </Link>
        </header>

        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-4 py-5">
          {/* Linear Step Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-sky-800">
              <span>{current.stepLabel}</span>
              <span>
                {activeIndex + 1} / {BINO_ONBOARDING_STEPS.length}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-sky-100">
              <div
                className="h-full rounded-full bg-navy-800 transition-all duration-300"
                style={{
                  width: `${((activeIndex + 1) / BINO_ONBOARDING_STEPS.length) * 100}%`,
                }}
              />
            </div>
          </div>

          <FrostedGlassCard
            padding="p-5"
            className="border border-sky-200/80 shadow-lg space-y-4"
          >
            <div
              className={`relative flex items-center justify-center rounded-2xl bg-gradient-to-br ${current.accentClass} py-4`}
            >
              <BinoMascot
                pose={current.pose}
                alt={`Karakter Bino: ${current.title}`}
                className="h-[155px] w-auto"
                sizes="155px"
              />
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
                {current.subtitle}
              </p>
              <h2 className="mt-1 text-xl font-extrabold text-navy-900">
                {current.title}
              </h2>
              <p className="mt-2 text-xs text-text-body leading-relaxed">
                {current.description}
              </p>
            </div>

            <ul className="space-y-1.5">
              {current.highlights.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-2 text-xs font-semibold text-navy-800"
                >
                  <span className="text-sky-600 font-black">✓</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </FrostedGlassCard>

          {/* Subtle Android App Promo for Mobile Web Users */}
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-sky-200/70 bg-white/80 px-3.5 py-2.5 text-[11px]">
            <span className="text-text-muted">
              Butuh cek detak jantung PPG &amp; alarm obat?
            </span>
            <a
              href="https://github.com/Rafa-Smart/BantuSehat/releases/latest"
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 font-bold text-sky-700 hover:underline"
            >
              Unduh APK
            </a>
          </div>
        </main>

        <footer className="mx-auto w-full max-w-md space-y-2 px-4 pb-5">
          <div className="flex items-center gap-2">
            {activeIndex > 0 && (
              <button
                type="button"
                onClick={() => setActiveIndex((prev) => Math.max(0, prev - 1))}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-navy-800 cursor-pointer"
              >
                Kembali
              </button>
            )}
            {isLast ? (
              <Link
                href="/masuk"
                onClick={markSeen}
                className="flex-1 text-center rounded-2xl bg-navy-800 py-3 text-sm font-bold text-white shadow-md"
              >
                Mulai &amp; Masuk
              </Link>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((prev) =>
                    Math.min(BINO_ONBOARDING_STEPS.length - 1, prev + 1),
                  )
                }
                className="flex-1 rounded-2xl bg-navy-800 py-3 text-sm font-bold text-white shadow-md cursor-pointer"
              >
                Lanjut →
              </button>
            )}
          </div>
          <div className="text-center">
            <Link
              href="/sos"
              className="text-[11px] font-bold text-rose-600 hover:underline"
            >
              Darurat Medis? Akses SOS 119 Tanpa Login
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
