'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { DashboardSummary } from '@/domain/entities/home-dashboard';
import { FrostedGlassCard } from '../components/frosted-glass-card';
import {
  ArrowRightIcon,
  ChatIcon,
  DocumentIcon,
  EmergencySirenIcon,
  InfoIcon,
  NearMeIcon,
  NorthEastIcon,
} from '../components/icons';
import { ExaminationCarousel } from './examination-carousel';
import { HomeReminderCard } from './home-reminder-card';
import { ServerConfigDialog } from './server-config-dialog';

export interface HomeDashboardProps {
  initialSummary: DashboardSummary;
  className?: string;
}

export function HomeDashboard({
  initialSummary,
  className = '',
}: HomeDashboardProps) {
  const [summary] = useState<DashboardSummary>(initialSummary);
  const [showConfig, setShowConfig] = useState(false);

  return (
    <div className={`w-full max-w-xl mx-auto space-y-6 pb-20 sm:pb-8 ${className}`}>
      {/* 1. Eyebrow Badge (Server Config trigger) */}
      <div className="flex items-center">
        <button
          type="button"
          onClick={() => setShowConfig(true)}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/70 hover:bg-white border border-sky-200/80 hover:border-sky-300 text-sky-800 shadow-xs transition-all cursor-pointer group text-left"
          aria-label="Buka konfigurasi dan status server"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[11px] font-bold tracking-wider uppercase">
            RUANG KESEHATAN ANDA
          </span>
          <span className="text-sky-600/70 group-hover:text-sky-800 transition-colors text-xs">
            ⚙️
          </span>
        </button>
      </div>

      {/* 2. Header & Subtitle */}
      <header className="space-y-1.5 text-left">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-800 tracking-tight leading-tight">
          Apa yang Anda
          <br />
          butuhkan hari ini?
        </h1>
        <p className="text-xs sm:text-sm text-text-muted leading-relaxed font-normal">
          Mulai dari keluhan, hasil lab, atau layanan kesehatan di sekitar Anda.
        </p>
      </header>

      {/* 3. Chat Hero Card */}
      <Link
        href="/app/chat"
        className="block group rounded-3xl focus:outline-none focus:ring-2 focus:ring-teal-500 active:scale-[0.99] transition-transform"
        aria-label="Mulai konsultasi kesehatan melalui chat. Buka konsultasi kesehatan."
      >
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1B6470] to-[#124755] p-5 sm:p-6 text-white text-left shadow-lg border border-white/30 transition-all group-hover:shadow-xl">
          {/* Ambient circle background decoration */}
          <div
            className="absolute -right-6 -top-8 w-36 h-36 rounded-full bg-white/10 border border-white/15 pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative z-10 space-y-4">
            {/* Top row: Chat badge & NorthEast arrow */}
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center text-white shadow-xs">
                <ChatIcon size={22} />
              </div>
              <span className="text-white/80 group-hover:text-white transition-colors">
                <NorthEastIcon size={18} />
              </span>
            </div>

            {/* Middle: Headline & description */}
            <div className="space-y-1">
              <h2 className="text-lg sm:text-xl font-extrabold text-white leading-tight">
                Mulai dari yang Anda rasakan
              </h2>
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed font-normal">
                Ceritakan keluhan dan dapatkan panduan awal yang mudah dipahami.
              </p>
            </div>

            {/* Bottom: Island CTA Button-in-Button */}
            <div className="pt-1">
              <div className="inline-flex items-center gap-3 px-4 py-2 rounded-full bg-white text-navy-800 text-xs sm:text-sm font-bold shadow-md group-hover:bg-slate-50 transition-colors">
                <span>Buka konsultasi</span>
                <span className="w-7 h-7 rounded-full bg-sky-100 flex items-center justify-center text-navy-800 group-hover:bg-sky-200 transition-colors">
                  <ArrowRightIcon size={14} />
                </span>
              </div>
            </div>
          </div>
        </div>
      </Link>

      {/* 4. Emergency SOS Card */}
      <Link
        href="/sos"
        className="block group rounded-2xl focus:outline-none focus:ring-2 focus:ring-rose-500 active:scale-[0.99] transition-transform"
        aria-label="Bantuan darurat dan profil ICE. Ambulans 119 dan kontak darurat."
      >
        <FrostedGlassCard
          radius={19}
          padding="p-3.5 sm:p-4"
          className="bg-[#FFF3F1]/95 border-[#F2D5D1] text-left hover:border-rose-300 transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFE5E1] text-[#B64439] flex items-center justify-center shrink-0 border border-rose-200 shadow-xs">
              <EmergencySirenIcon size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-bold text-[#873D36] truncate">
                Bantuan darurat &amp; profil ICE
              </h3>
              <p className="text-xs text-[#765B58] mt-0.5 truncate">
                Ambulans 119 dan kontak darurat
              </p>
            </div>
            <span className="text-[#873D36] shrink-0 group-hover:translate-x-0.5 transition-transform">
              <ArrowRightIcon size={16} />
            </span>
          </div>
        </FrostedGlassCard>
      </Link>

      {/* Pusat Deteksi Dini Hub */}
      <section className="space-y-3" aria-labelledby="screening-hub-title">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5 text-left">
            <div className="flex items-center gap-1.5">
              <span className="text-base" aria-hidden="true">🩺</span>
              <h2 id="screening-hub-title" className="text-sm font-extrabold text-navy-800 uppercase tracking-wider">
                Pusat Deteksi Dini
              </h2>
            </div>
            <p className="text-xs text-text-muted">
              Mencegah lebih baik daripada mengobati
            </p>
          </div>
          <Link
            href="/app/skrining"
            className="text-xs font-bold text-teal-700 hover:text-teal-800 transition-colors"
          >
            Lihat semua &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <Link
            href="/app/skrining?module=diabetes"
            className="group rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500 active:scale-[0.98] transition-transform"
          >
            <FrostedGlassCard
              radius={18}
              padding="p-3"
              className="bg-emerald-50/70 hover:bg-emerald-50 border-emerald-100/80 text-left h-full transition-all"
            >
              <span className="text-xl mb-1 block" aria-hidden="true">🩸</span>
              <h3 className="text-xs font-bold text-emerald-950 truncate">
                Diabetes Melitus
              </h3>
              <p className="text-[11px] text-emerald-800/80 mt-0.5 line-clamp-2 leading-tight">
                Gula darah &amp; luka kaki
              </p>
            </FrostedGlassCard>
          </Link>

          <Link
            href="/app/skrining?module=dengue"
            className="group rounded-2xl focus:outline-none focus:ring-2 focus:ring-rose-500 active:scale-[0.98] transition-transform"
          >
            <FrostedGlassCard
              radius={18}
              padding="p-3"
              className="bg-rose-50/70 hover:bg-rose-50 border-rose-100/80 text-left h-full transition-all"
            >
              <span className="text-xl mb-1 block" aria-hidden="true">🦟</span>
              <h3 className="text-xs font-bold text-rose-950 truncate">
                Demam Berdarah
              </h3>
              <p className="text-[11px] text-rose-800/80 mt-0.5 line-clamp-2 leading-tight">
                Fase kritis &amp; tanda syok
              </p>
            </FrostedGlassCard>
          </Link>

          <Link
            href="/app/skrining?module=tbc"
            className="group rounded-2xl focus:outline-none focus:ring-2 focus:ring-amber-500 active:scale-[0.98] transition-transform"
          >
            <FrostedGlassCard
              radius={18}
              padding="p-3"
              className="bg-amber-50/70 hover:bg-amber-50 border-amber-100/80 text-left h-full transition-all"
            >
              <span className="text-xl mb-1 block" aria-hidden="true">🫁</span>
              <h3 className="text-xs font-bold text-amber-950 truncate">
                Tuberkulosis (TBC)
              </h3>
              <p className="text-[11px] text-amber-800/80 mt-0.5 line-clamp-2 leading-tight">
                Batuk lama &amp; keringat malam
              </p>
            </FrostedGlassCard>
          </Link>

          <Link
            href="/app/skrining?module=malaria"
            className="group rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500 active:scale-[0.98] transition-transform"
          >
            <FrostedGlassCard
              radius={18}
              padding="p-3"
              className="bg-sky-50/70 hover:bg-sky-50 border-sky-100/80 text-left h-full transition-all"
            >
              <span className="text-xl mb-1 block" aria-hidden="true">🔬</span>
              <h3 className="text-xs font-bold text-sky-950 truncate">
                Malaria Tropika
              </h3>
              <p className="text-[11px] text-sky-800/80 mt-0.5 line-clamp-2 leading-tight">
                Riwayat daerah endemis
              </p>
            </FrostedGlassCard>
          </Link>
        </div>
      </section>

      {/* 5. Examination Section (Lab, Skin, Wound) */}
      <ExaminationCarousel showSwipeHint />

      {/* 6. Radar / Health Services Card */}
      <Link
        href="/app/radar"
        className="block group rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500 active:scale-[0.99] transition-transform"
        aria-label="Cari layanan kesehatan. Fasilitas dan obat di sekitar Anda."
      >
        <FrostedGlassCard
          radius={22}
          padding="p-3.5 sm:p-4"
          className="bg-[#E5F0ED]/90 border-slate-200/90 text-left hover:border-teal-300 transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white text-navy-800 flex items-center justify-center shrink-0 border border-slate-200/70 shadow-xs">
              <NearMeIcon size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-bold text-navy-800 truncate">
                Cari layanan kesehatan
              </h3>
              <p className="text-xs text-text-muted mt-0.5 truncate">
                Fasilitas dan obat di sekitar Anda
              </p>
            </div>
            <span className="text-navy-800 shrink-0 group-hover:translate-x-0.5 transition-transform">
              <ArrowRightIcon size={16} />
            </span>
          </div>
        </FrostedGlassCard>
      </Link>

      {/* 7. Medication & Wound Reminders Card with 7-Day Streak */}
      <HomeReminderCard summary={summary} />

      {/* 8. Medical Records (SOAP) Card */}
      <Link
        href="/app/catatan"
        className="block group rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500 active:scale-[0.99] transition-transform"
        aria-label="Catatan kesehatan. Tinjau ringkasan dan dokumen SOAP."
      >
        <FrostedGlassCard
          radius={21}
          padding="p-3.5 sm:p-4"
          className="bg-white/80 border-slate-200/90 text-left hover:border-sky-300 transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-100 text-navy-800 flex items-center justify-center shrink-0 border border-sky-200/60 shadow-xs">
              <DocumentIcon size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-bold text-navy-800 truncate">
                Catatan kesehatan
              </h3>
              <p className="text-xs text-text-muted mt-0.5 truncate">
                Tinjau ringkasan dan dokumen SOAP
              </p>
            </div>
            <span className="text-text-muted group-hover:text-navy-800 shrink-0 group-hover:translate-x-0.5 transition-transform">
              <ArrowRightIcon size={16} />
            </span>
          </div>
        </FrostedGlassCard>
      </Link>

      {/* 9. Disclaimer Medis Footer */}
      <div className="flex items-start gap-2 pt-2 text-left text-text-muted text-xs leading-relaxed">
        <span className="shrink-0 mt-0.5 text-text-muted">
          <InfoIcon size={16} />
        </span>
        <p>
          Informasi HEALTY tidak menggantikan pemeriksaan tenaga medis. Jika keadaan darurat, hubungi 119.
        </p>
      </div>

      {/* Server Config Modal */}
      <ServerConfigDialog
        isOpen={showConfig}
        onClose={() => setShowConfig(false)}
      />
    </div>
  );
}
