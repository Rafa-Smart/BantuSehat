'use client';

import Link from 'next/link';
import { FrostedGlassCard } from '../components/frosted-glass-card';
import {
  BiotechIcon,
  FaceSkinIcon,
  HealingIcon,
  NorthEastIcon,
  SwipeIcon,
} from '../components/icons';

export interface ExaminationCarouselProps {
  showSwipeHint?: boolean;
  className?: string;
}

interface ServiceCardItem {
  id: string;
  title: string;
  detail: string;
  href: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

const SERVICE_CARDS: ServiceCardItem[] = [
  {
    id: 'lab',
    title: 'Hasil lab',
    detail: 'Foto atau dokumen',
    href: '/app/pindai?tab=lab',
    icon: BiotechIcon,
  },
  {
    id: 'derma',
    title: 'Kulit',
    detail: 'Tinjau foto kulit',
    href: '/app/pindai?tab=derma',
    icon: FaceSkinIcon,
  },
  {
    id: 'wound',
    title: 'Luka',
    detail: 'Pantau kondisi luka',
    href: '/app/pindai?tab=luka',
    icon: HealingIcon,
  },
  {
    id: 'heart-rate',
    title: 'Detak jantung',
    detail: 'Khusus Aplikasi Android 🔒',
    href: '/app/detak-jantung',
    icon: BiotechIcon,
  },
  {
    id: 'visual-acuity',
    title: 'Penglihatan',
    detail: 'Tumbling E · kalibrasi layar',
    href: '/app/tes-penglihatan',
    icon: BiotechIcon,
  },
  {
    id: 'astigmatism',
    title: 'Astigmatisme',
    detail: 'Astigmatic dial · indikatif',
    href: '/app/tes-astigmatisme',
    icon: BiotechIcon,
  },
  {
    id: 'color-vision',
    title: 'Skrining warna',
    detail: 'Plat titik · non-Ishihara',
    href: '/app/skrining-warna',
    icon: BiotechIcon,
  },
  {
    id: 'vision-suite',
    title: 'Penglihatan lanjutan',
    detail: 'Kontras, Amsler, Jaeger · non-diagnostik',
    href: '/app/tes-penglihatan-lanjutan',
    icon: BiotechIcon,
  },
  {
    id: 'hearing-screening',
    title: 'Pendengaran',
    detail: 'Pure-tone · headphone',
    href: '/app/tes-pendengaran',
    icon: BiotechIcon,
  },
  {
    id: 'cognitive-screening',
    title: 'Kognitif',
    detail: 'Reaksi & memori · non-diagnostik',
    href: '/app/pemantauan-kognitif',
    icon: BiotechIcon,
  },
  {
    id: 'hand-tremor',
    title: 'Gerakan tangan',
    detail: 'Sensor Android · riwayat',
    href: '/app/gerakan-tangan',
    icon: BiotechIcon,
  },
  {
    id: 'motor-screening',
    title: 'Motorik & Tapping',
    detail: 'Spiral Archimedes & Finger Tapping',
    href: '/app/skrining-motorik',
    icon: BiotechIcon,
  },
];

export function ExaminationCarousel({
  showSwipeHint = false,
  className = '',
}: ExaminationCarouselProps) {
  return (
    <section className={`space-y-3.5 ${className}`} aria-labelledby="examination-heading">
      {/* Heading & Swipe Hint */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 id="examination-heading" className="text-lg font-bold text-navy-800 tracking-tight">
            Pemeriksaan
          </h2>
          <p className="text-xs text-text-muted mt-0.5">Pilih jenis yang sesuai</p>
        </div>

        {showSwipeHint ? (
          <div className="flex items-center gap-1 text-[11px] font-semibold text-text-muted">
            <SwipeIcon size={14} className="text-text-muted" />
            <span>Geser</span>
          </div>
        ) : null}
      </div>

      {/* 3 Horizontal Cards (scrollable on mobile, 3-column grid on desktop) */}
      <div className="flex sm:grid sm:grid-cols-3 gap-3 overflow-x-auto pb-1.5 pt-0.5 no-scrollbar scroll-smooth snap-x snap-mandatory">
        {SERVICE_CARDS.map((card) => {
          const IconComp = card.icon;
          return (
            <Link
              key={card.id}
              href={card.href}
              aria-label={`${card.title}. ${card.detail}`}
              className="shrink-0 w-[160px] sm:w-auto snap-start focus:outline-none focus:ring-2 focus:ring-sky-500 rounded-2xl group transition-transform active:scale-[0.98]"
            >
              <FrostedGlassCard
                radius={21}
                padding="p-3.5 sm:p-4"
                enableDoubleBezel
                className="h-full flex flex-col justify-between space-y-4 hover:border-sky-300 transition-all text-left"
              >
                {/* Top: Icon Badge & NorthEast Arrow */}
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-sky-100/90 text-navy-800 flex items-center justify-center shadow-xs border border-sky-200/60 group-hover:bg-sky-200/80 transition-colors">
                    <IconComp size={20} />
                  </div>
                  <span className="text-text-muted/70 group-hover:text-navy-800 transition-colors">
                    <NorthEastIcon size={15} />
                  </span>
                </div>

                {/* Bottom: Title & Detail */}
                <div className="space-y-0.5">
                  <h3 className="text-sm font-bold text-navy-800 group-hover:text-sky-700 transition-colors">
                    {card.title}
                  </h3>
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
