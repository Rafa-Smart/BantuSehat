'use client';

import Link from 'next/link';
import { FrostedGlassCard } from '../components/frosted-glass-card';
import {
  AstigmatismDialIcon,
  BiotechIcon,
  BrainSparkIcon,
  ColorPaletteIcon,
  EarWaveIcon,
  EyeAcuityIcon,
  FaceSkinIcon,
  HealingIcon,
  MotorSpiralIcon,
  NorthEastIcon,
  SwipeIcon,
  TremorPulseIcon,
} from '../components/icons';

export interface ExaminationCarouselProps {
  showSwipeHint?: boolean;
  className?: string;
}

interface ServiceCardItem {
  id: string;
  title: string;
  detail: string;
  domain: string;
  accentClass: string;
  href: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

const SERVICE_CARDS: ServiceCardItem[] = [
  {
    id: 'early-detection-hub',
    title: 'Lab Deteksi Dini',
    detail: '4 bidang · 22 tes kesehatan',
    domain: 'Semua Domain',
    accentClass: 'bg-navy-800 text-white border-navy-800',
    href: '/app/deteksi-dini',
    icon: EyeAcuityIcon,
  },
  {
    id: 'lab',
    title: 'Hasil lab',
    detail: 'Foto atau dokumen',
    domain: 'Pindai AI',
    accentClass: 'bg-sky-100/90 text-navy-800 border-sky-200/60',
    href: '/app/pindai?tab=lab',
    icon: BiotechIcon,
  },
  {
    id: 'derma',
    title: 'Kulit',
    detail: 'Tinjau foto kulit',
    domain: 'Pindai AI',
    accentClass: 'bg-sky-100/90 text-navy-800 border-sky-200/60',
    href: '/app/pindai?tab=derma',
    icon: FaceSkinIcon,
  },
  {
    id: 'wound',
    title: 'Luka',
    detail: 'Pantau kondisi luka',
    domain: 'Pindai AI',
    accentClass: 'bg-sky-100/90 text-navy-800 border-sky-200/60',
    href: '/app/pindai?tab=luka',
    icon: HealingIcon,
  },
  {
    id: 'visual-acuity',
    title: 'Ketajaman mata',
    detail: 'Tes baca huruf bertahap',
    domain: 'Mata',
    accentClass: 'bg-sky-100 text-sky-800 border-sky-200',
    href: '/app/tes-penglihatan',
    icon: EyeAcuityIcon,
  },
  {
    id: 'vision-suite',
    title: 'Penglihatan lanjutan',
    detail: 'Tes tambahan: kontras, titik buta, dan baca dekat',
    domain: 'Mata',
    accentClass: 'bg-sky-100 text-sky-800 border-sky-200',
    href: '/app/tes-penglihatan-lanjutan',
    icon: EyeAcuityIcon,
  },
  {
    id: 'astigmatism',
    title: 'Pola garis radial',
    detail: 'Lihat pola garis pada layar',
    domain: 'Mata',
    accentClass: 'bg-sky-100 text-sky-800 border-sky-200',
    href: '/app/tes-astigmatisme',
    icon: AstigmatismDialIcon,
  },
  {
    id: 'color-vision',
    title: 'Skrining warna',
    detail: '12 tes warna di layar; bukan kartu Ishihara',
    domain: 'Mata',
    accentClass: 'bg-sky-100 text-sky-800 border-sky-200',
    href: '/app/skrining-warna',
    icon: ColorPaletteIcon,
  },
  {
    id: 'hearing-screening',
    title: 'Pendengaran & THI',
    detail: 'Tes nada dan telinga berdenging',
    domain: 'Telinga',
    accentClass: 'bg-teal-100 text-teal-800 border-teal-200',
    href: '/app/tes-pendengaran',
    icon: EarWaveIcon,
  },
  {
    id: 'cognitive-screening',
    title: 'Kognitif',
    detail: '8 tugas daya ingat & fokus',
    domain: 'Kognitif',
    accentClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    href: '/app/pemantauan-kognitif',
    icon: BrainSparkIcon,
  },
  {
    id: 'motor-screening',
    title: 'Motorik & Tapping',
    detail: 'Gambar spiral & ketuk jari',
    domain: 'Motorik',
    accentClass: 'bg-amber-100 text-amber-800 border-amber-200',
    href: '/app/skrining-motorik',
    icon: MotorSpiralIcon,
  },
  {
    id: 'hand-tremor',
    title: 'Gerakan tangan',
    detail: 'Getaran tangan (sensor Android)',
    domain: 'Motorik',
    accentClass: 'bg-amber-100 text-amber-800 border-amber-200',
    href: '/app/gerakan-tangan',
    icon: TremorPulseIcon,
  },
];

export function ExaminationCarousel({
  showSwipeHint = false,
  className = '',
}: ExaminationCarouselProps) {
  return (
    <section className={`space-y-3.5 ${className}`} aria-labelledby="examination-heading">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 id="examination-heading" className="text-lg font-bold text-navy-800 tracking-tight">
            Pemeriksaan &amp; Deteksi Dini
          </h2>
          <p className="text-xs text-text-muted mt-0.5">
            Pilih tugas skrining mandiri dan baca batas hasil di tiap modul
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/app/deteksi-dini"
            className="text-xs font-bold text-sky-700 hover:text-navy-800 transition-colors"
          >
            Semua domain &rarr;
          </Link>
          {showSwipeHint ? (
            <div className="flex items-center gap-1 text-[11px] font-semibold text-text-muted">
              <SwipeIcon size={14} className="text-text-muted" />
              <span>Geser</span>
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex sm:grid sm:grid-cols-3 gap-3 overflow-x-auto pb-1.5 pt-0.5 no-scrollbar scroll-smooth snap-x snap-mandatory">
        {SERVICE_CARDS.map((card) => {
          const IconComp = card.icon;
          return (
            <Link
              key={card.id}
              href={card.href}
              aria-label={`${card.title}. ${card.detail}`}
              className="shrink-0 w-[174px] sm:w-auto snap-start focus:outline-none focus:ring-2 focus:ring-sky-500 rounded-2xl group transition-transform active:scale-[0.98]"
            >
              <FrostedGlassCard
                radius={21}
                padding="p-3.5 sm:p-4"
                enableDoubleBezel
                className="h-full flex flex-col justify-between space-y-3 hover:border-sky-300 transition-all text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-xs border transition-colors ${card.accentClass}`}
                  >
                    <IconComp size={20} />
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-text-muted">
                    {card.domain}
                  </span>
                </div>

                <div className="space-y-0.5">
                  <div className="flex items-center justify-between gap-1">
                    <h3 className="text-sm font-bold text-navy-800 group-hover:text-sky-700 transition-colors">
                      {card.title}
                    </h3>
                    <NorthEastIcon
                      size={14}
                      className="shrink-0 text-text-muted/70 group-hover:text-navy-800"
                    />
                  </div>
                  <p className="text-xs text-text-muted leading-snug">{card.detail}</p>
                </div>
              </FrostedGlassCard>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
