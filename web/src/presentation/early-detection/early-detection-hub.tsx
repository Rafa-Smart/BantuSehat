'use client';

import Link from 'next/link';
import { useState } from 'react';
import { FrostedGlassCard } from '../components/frosted-glass-card';
import {
  AstigmatismDialIcon,
  BrainSparkIcon,
  ColorPaletteIcon,
  EarWaveIcon,
  EyeAcuityIcon,
  MotorSpiralIcon,
  NorthEastIcon,
  TremorPulseIcon,
} from '../components/icons';

type DomainId = 'vision' | 'hearing' | 'cognitive' | 'motor';

interface DomainModule {
  title: string;
  subtitle: string;
  badge: string;
  duration: string;
  href: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

const DOMAIN_META: Record<
  DomainId,
  { label: string; accent: string; pill: string; modules: readonly DomainModule[] }
> = {
  vision: {
    label: 'Penglihatan (8 Tes)',
    accent: 'bg-sky-600 text-white border-sky-600',
    pill: 'bg-sky-50 text-sky-800',
    modules: [
      {
        title: 'Ketajaman Penglihatan (Adaptive Staircase)',
        subtitle: 'Tumbling E & Landolt C · 1-up 2-down logMAR · Snellen & crowding bars',
        badge: 'Peek Acuity Style',
        duration: '±2 mnt',
        href: '/app/tes-penglihatan',
        icon: EyeAcuityIcon,
      },
      {
        title: 'Suite Penglihatan Lanjutan (5 Tes)',
        subtitle: 'Kontras Pelli-Robson (Gamma sRGB), Amsler 20×20, Jaeger Verifikasi, Duokrom 3-Trial, Lapang Pandang 20-Trial',
        badge: '5 Sub-Tes',
        duration: '±2–5 mnt',
        href: '/app/tes-penglihatan-lanjutan',
        icon: EyeAcuityIcon,
      },
      {
        title: 'Astigmatisme (Clock Dial + Cek Ortogonal)',
        subtitle: 'Ketuk langsung garis radial jam 1–12 & konfirmasi sudut tegak lurus 90°',
        badge: 'Cross-Check Aksis',
        duration: '±1 mnt',
        href: '/app/tes-astigmatisme',
        icon: AstigmatismDialIcon,
      },
      {
        title: 'Skrining Warna (12 Plat Multi-Sumbu)',
        subtitle: '2 plat kontrol + Protan, Deutan, dan Tritan dengan pilihan 4-AFC',
        badge: 'Protan · Deutan · Tritan',
        duration: '±2 mnt',
        href: '/app/skrining-warna',
        icon: ColorPaletteIcon,
      },
    ],
  },
  hearing: {
    label: 'Pendengaran & Tinnitus (3 Modul)',
    accent: 'bg-teal-700 text-white border-teal-700',
    pill: 'bg-teal-50 text-teal-800',
    modules: [
      {
        title: 'Nada Murni Hughson-Westlake + Digits-in-Noise + THI-25',
        subtitle: 'Cek stereo L/R, 7 level logaritmik + catch trials, uji angka dalam kebisingan (WHO hearWHO style), & kuesioner penuh 25 item THI (FKUI-RSCM)',
        badge: 'HW + DIN + THI-25',
        duration: '±3–5 mnt',
        href: '/app/tes-pendengaran',
        icon: EarWaveIcon,
      },
    ],
  },
  cognitive: {
    label: 'Kognitif (8 Tugas)',
    accent: 'bg-indigo-600 text-white border-indigo-600',
    pill: 'bg-indigo-50 text-indigo-800',
    modules: [
      {
        title: 'Baterai Kognitif Terstandar (8 Tugas)',
        subtitle: 'PVT Reaksi 10-Trial, Memori 5-Kata (Free + Recognition), TMT-A/B Spasial 2D, Stroop 24-Trial, Digit Span WAIS, SDMT 9-Simbol, Clock Drawing Digital',
        badge: 'Konteks Usia & Latihan',
        duration: '±2–8 mnt',
        href: '/app/pemantauan-kognitif',
        icon: BrainSparkIcon,
      },
    ],
  },
  motor: {
    label: 'Motorik & Keseimbangan (4 Tes)',
    accent: 'bg-amber-600 text-white border-amber-600',
    pill: 'bg-amber-50 text-amber-800',
    modules: [
      {
        title: 'Spiral Archimedes FFT & Dual-Pad Finger Tapping',
        subtitle: 'Color-coded spiral trace + frekuensi tremor 3–12 Hz, kecepatan & fatigue slope 5-bin',
        badge: 'FFT + Fatigue Slope',
        duration: '±2 mnt',
        href: '/app/skrining-motorik',
        icon: MotorSpiralIcon,
      },
      {
        title: 'Riwayat Gerakan Tangan IMU (Sensor Android)',
        subtitle: 'Pantau RMS percepatan, spektrum 4–12 Hz, & giroskop dari sesi aplikasi Android',
        badge: 'IMU 50Hz',
        href: '/app/gerakan-tangan',
        duration: 'Riwayat',
        icon: TremorPulseIcon,
      },
    ],
  },
};

export function EarlyDetectionHub() {
  const [domain, setDomain] = useState<DomainId>('vision');
  const active = DOMAIN_META[domain];

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700">
            Laboratorium Skrining Mandiri
          </p>
          <h1 className="text-2xl font-bold text-navy-800">
            Pusat Deteksi Dini Terstandar
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            4 domain skrining psikometrik &amp; sensorik dengan kontrol reliabilitas dan visualisasi klinis. Bersifat indikatif non-diagnostik.
          </p>
        </div>
        <Link
          href="/app"
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy-800 hover:bg-slate-50"
        >
          Kembali ke Beranda
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {(Object.keys(DOMAIN_META) as DomainId[]).map((id) => {
          const meta = DOMAIN_META[id];
          const isSelected = domain === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setDomain(id)}
              className={`rounded-2xl border px-4 py-2.5 text-sm font-bold transition ${
                isSelected
                  ? meta.accent
                  : 'border-sky-200 bg-white text-navy-800 hover:bg-sky-50'
              }`}
            >
              {meta.label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {active.modules.map((mod) => {
          const IconComp = mod.icon;
          return (
            <Link key={mod.title} href={mod.href} className="group block rounded-3xl">
              <FrostedGlassCard
                radius={24}
                padding="p-5"
                enableDoubleBezel
                className="h-full transition hover:border-sky-300"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${active.pill}`}>
                    <IconComp size={22} />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${active.pill}`}>
                      {mod.badge}
                    </span>
                    <span className="text-xs font-medium text-text-muted">{mod.duration}</span>
                  </div>
                </div>
                <div className="mt-4 flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-navy-800 group-hover:text-sky-700">
                      {mod.title}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-text-muted">
                      {mod.subtitle}
                    </p>
                  </div>
                  <NorthEastIcon size={16} className="mt-1 shrink-0 text-text-muted group-hover:text-navy-800" />
                </div>
              </FrostedGlassCard>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
