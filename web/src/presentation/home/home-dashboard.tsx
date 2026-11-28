'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { HomeDashboardRepositoryImpl } from '@/data/home/home-dashboard-repository-impl';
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
import { UiGlyph } from '../components/ui-glyph';
import { BinoMascot } from '../components/bino-mascot';

export interface HomeDashboardProps {
  initialSummary: DashboardSummary;
  className?: string;
}

export function HomeDashboard({
  initialSummary,
  className = '',
}: HomeDashboardProps) {
  const [summary, setSummary] = useState<DashboardSummary>(initialSummary);
  const [showConfig, setShowConfig] = useState(false);

  useEffect(() => {
    let active = true;
    const repository = new HomeDashboardRepositoryImpl();
    const refresh = () => repository.getSummary().then((next) => {
      if (active) setSummary(next);
    }).catch(() => {});
    void refresh();
    window.addEventListener('healty:reminders-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      active = false;
      window.removeEventListener('healty:reminders-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  return (
    <div className={`mx-auto grid w-full grid-cols-1 gap-4 pb-20 md:grid-cols-2 md:gap-5 md:pb-8 xl:grid-cols-12 xl:gap-4 ${className}`}>
      {/* 1. Eyebrow Badge (Server Config trigger & PIN Dokter Quick Access) */}
      <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2 xl:col-span-12">
        <button
          type="button"
          onClick={() => setShowConfig(true)}
          className="group inline-flex min-h-10 items-center gap-2 rounded-full bg-white/75 px-3.5 text-left text-sky-800 ring-1 ring-white/90 transition-[background-color,transform] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-white active:scale-[0.98]"
          aria-label="Buka konfigurasi dan status server"
        >
          <span className="h-2 w-2 rounded-full bg-sky-600" />
          <span className="text-[11px] font-bold tracking-wider uppercase">
            RUANG KESEHATAN ANDA
          </span>
          <span className="text-sky-600/70 group-hover:text-sky-800 transition-colors text-xs">
            <UiGlyph name="settings" size={14} />
          </span>
        </button>

        <Link
          href="/periksa"
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-sky-50/90 px-3.5 text-left text-navy-800 ring-1 ring-sky-200/80 transition-all hover:bg-sky-100 active:scale-[0.98]"
          aria-label="Tunjukkan PIN Sesi Dokter Handshake"
        >
          <UiGlyph name="health" size={16} className="text-sky-700" />
          <span className="text-[11px] font-bold tracking-wider uppercase">
            PIN DOKTER HANDSHAKE
          </span>
          <span className="text-sky-600 text-xs">
            <NorthEastIcon size={12} />
          </span>
        </Link>
      </div>

      {/* 2. Header & Subtitle */}
      <header className="space-y-2 text-left md:col-span-2 xl:col-span-12 mb-1">
        <h1 className="text-3xl sm:text-4xl xl:text-[clamp(2.7rem,3vw,3.5rem)] font-bold text-navy-800 tracking-[-0.045em] leading-[1.08]">
          Apa yang Anda
          <br />
          butuhkan hari ini?
        </h1>
        <p className="text-sm sm:text-base text-text-muted leading-relaxed font-normal max-w-xl">
          Mulai dari keluhan, hasil lab, atau layanan kesehatan di sekitar Anda.
        </p>
      </header>

      {/* 3. Chat Hero Card */}
      <Link
        href="/app/chat"
        className="block group rounded-3xl md:col-span-2 xl:col-span-7 xl:row-span-2 focus:outline-none focus:ring-2 focus:ring-sky-500 active:scale-[0.99] transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
        aria-label="Mulai konsultasi kesehatan melalui chat. Buka konsultasi kesehatan."
      >
        <div className="relative h-full min-h-[280px] overflow-hidden rounded-[30px] bg-gradient-to-br from-[#0b3448] via-[#12546e] to-[#267b9a] p-6 text-left text-white ring-[5px] ring-white/60 shadow-[0_24px_70px_rgba(15,76,87,0.14)] transition-transform duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:-translate-y-1 md:p-8 xl:min-h-[350px] xl:p-8">
          {/* Ambient circle background decoration */}
          <div
            className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 ring-1 ring-white/15"
            aria-hidden="true"
          />

          <div className="relative z-10 flex h-full flex-col justify-between gap-8">
            {/* Top row: Chat badge and Bino */}
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center text-white shadow-xs">
                <ChatIcon size={22} />
              </div>
              <BinoMascot pose="chat" className="h-32 w-auto drop-shadow-[0_12px_18px_rgba(1,29,42,0.16)] sm:h-36 xl:h-44" sizes="(max-width: 640px) 128px, (max-width: 1280px) 144px, 176px" />
            </div>

            {/* Middle: Headline & description */}
            <div className="space-y-1">
              <h2 className="text-xl sm:text-2xl xl:text-3xl font-bold text-white leading-tight tracking-tight">
                Mulai dari yang Anda rasakan
              </h2>
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed font-normal">
                Ceritakan keluhan dan dapatkan panduan awal yang mudah dipahami.
              </p>
            </div>

            {/* Bottom: Island CTA Button-in-Button */}
            <div className="pt-1">
              <div className="inline-flex items-center gap-3 rounded-full bg-white px-4 py-2 text-xs font-bold text-navy-800 transition-colors duration-500 group-hover:bg-sky-50 sm:text-sm">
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
        className="block group rounded-2xl md:col-span-2 xl:col-span-5 focus:outline-none focus:ring-2 focus:ring-rose-500 active:scale-[0.99] transition-transform"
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
      <section className="space-y-3 md:col-span-2 xl:col-span-5" aria-labelledby="screening-hub-title">
        <div className="flex items-center justify-between gap-2">
          <div className="space-y-0.5 text-left">
            <div className="flex items-center gap-1.5">
              <UiGlyph name="health" size={18} className="text-sky-700" />
              <h2 id="screening-hub-title" className="text-sm font-extrabold text-navy-800 uppercase tracking-wider">
                Pusat Deteksi Dini (14 Modul)
              </h2>
            </div>
            <p className="text-xs text-text-muted">
              Skrining penyakit klinis, tes panca indra, kognitif, motorik, &amp; sensor
            </p>
          </div>
          <Link
            href="/app/skrining"
            className="text-xs font-bold text-sky-700 hover:text-navy-800 transition-colors shrink-0"
          >
            Semua 14 modul &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <Link
            href="/app/skrining?module=diabetes"
            className="group rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500 active:scale-[0.98] transition-transform"
          >
            <FrostedGlassCard
              radius={18}
              padding="p-3"
              className="h-full bg-white/75 text-left ring-1 ring-white/80 transition-[background-color,transform] duration-500 hover:bg-sky-50/90"
            >
              <UiGlyph name="drop" size={20} className="mb-1 text-sky-700" />
              <h3 className="truncate text-xs font-bold text-navy-900">
                Diabetes Melitus
              </h3>
              <p className="mt-0.5 line-clamp-2 text-[11px] leading-tight text-text-muted">
                Gula darah &amp; luka kaki
              </p>
            </FrostedGlassCard>
          </Link>

          <Link
            href="/app/skrining?module=dengue"
            className="group rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500 active:scale-[0.98] transition-transform"
          >
            <FrostedGlassCard
              radius={18}
              padding="p-3"
              className="h-full bg-white/75 text-left ring-1 ring-white/80 transition-[background-color,transform] duration-500 hover:bg-sky-50/90"
            >
              <UiGlyph name="alert" size={20} className="mb-1 text-sky-700" />
              <h3 className="truncate text-xs font-bold text-navy-900">
                Demam Berdarah
              </h3>
              <p className="mt-0.5 line-clamp-2 text-[11px] leading-tight text-text-muted">
                Fase kritis &amp; tanda syok
              </p>
            </FrostedGlassCard>
          </Link>

          <Link
            href="/app/skrining?module=tbc"
            className="group rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500 active:scale-[0.98] transition-transform"
          >
            <FrostedGlassCard
              radius={18}
              padding="p-3"
              className="h-full bg-white/75 text-left ring-1 ring-white/80 transition-[background-color,transform] duration-500 hover:bg-sky-50/90"
            >
              <UiGlyph name="health" size={20} className="mb-1 text-sky-700" />
              <h3 className="truncate text-xs font-bold text-navy-900">
                Tuberkulosis (TBC)
              </h3>
              <p className="mt-0.5 line-clamp-2 text-[11px] leading-tight text-text-muted">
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
              className="h-full bg-white/75 text-left ring-1 ring-white/80 transition-[background-color,transform] duration-500 hover:bg-sky-50/90"
            >
              <UiGlyph name="lab" size={20} className="mb-1 text-sky-700" />
              <h3 className="truncate text-xs font-bold text-navy-900">
                Malaria Tropika
              </h3>
              <p className="mt-0.5 line-clamp-2 text-[11px] leading-tight text-text-muted">
                Riwayat daerah endemis
              </p>
            </FrostedGlassCard>
          </Link>
        </div>

        {/* Pintasan Paritas Mobile: Deteksi Dini, Riwayat Skrining, & Sensor Android */}
        <div className="flex flex-wrap gap-2 pt-1">
          <Link
            href="/app/deteksi-dini"
            className="inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-xs font-bold text-sky-800 transition-colors"
          >
            <span>Tes Mata, Telinga, Kognitif &amp; Motorik</span>
          </Link>
          <Link
            href="/app/skrining?tab=history"
            className="inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-navy-800 transition-colors"
          >
            <span>Riwayat Skrining</span>
          </Link>
          <Link
            href="/app/detak-jantung"
            className="inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors"
          >
            <span>Detak Jantung (Android)</span>
          </Link>
          <Link
            href="/app/gerakan-tangan"
            className="inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors"
          >
            <span>Tremor IMU (Android)</span>
          </Link>
        </div>
      </section>

      {/* Panduan Memilih Layanan Kesehatan (Desktop Ergonomic Route Guide) */}
      <section className="space-y-3 md:col-span-2 xl:col-span-12" aria-labelledby="guide-heading">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5 text-left">
            <div className="flex items-center gap-1.5">
              <UiGlyph name="shield" size={17} className="text-sky-700" />
              <h2 id="guide-heading" className="text-sm font-extrabold text-navy-800 uppercase tracking-wider">
                Panduan Cepat Memilih Layanan
              </h2>
            </div>
            <p className="text-xs text-text-muted">
              Pilih alur klinis berdasarkan data atau kondisi yang Anda miliki saat ini
            </p>
          </div>
          <BinoMascot pose="thinking" className="h-12 w-auto shrink-0 sm:h-14" sizes="56px" />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {/* 1. Lab Card */}
          <Link
            href="/app/scan"
            className="group block rounded-3xl focus:outline-none focus:ring-2 focus:ring-sky-500 active:scale-[0.98] transition-transform"
          >
            <FrostedGlassCard
              radius={24}
              padding="p-5"
              className="bg-white/90 hover:bg-white border-slate-200/90 hover:border-sky-300 text-left h-full flex flex-col justify-between transition-all shadow-xs"
            >
              <div className="space-y-2.5">
                <div className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-700 border border-sky-100 flex items-center justify-center">
                  <UiGlyph name="lab" size={22} />
                </div>
                <h3 className="text-sm font-bold text-navy-800 group-hover:text-sky-700 transition-colors">
                  Punya Lembar Hasil Lab?
                </h3>
                <p className="text-xs text-text-muted leading-relaxed">
                  Unggah foto atau dokumen hasil lab untuk membaca nilai penting dan menyiapkan pertanyaan bagi tenaga kesehatan.
                </p>
              </div>
              <div className="pt-4 flex items-center gap-1.5 text-xs font-bold text-sky-700">
                <span>Pindai Lembar Lab</span>
                <span className="group-hover:translate-x-1 transition-transform">
                  <ArrowRightIcon size={14} />
                </span>
              </div>
            </FrostedGlassCard>
          </Link>

          {/* 2. Skin / Wound Card */}
          <Link
            href="/app/scan"
            className="group block rounded-3xl focus:outline-none focus:ring-2 focus:ring-sky-500 active:scale-[0.98] transition-transform"
          >
            <FrostedGlassCard
              radius={24}
              padding="p-5"
              className="bg-white/90 hover:bg-white border-slate-200/90 hover:border-sky-300 text-left h-full flex flex-col justify-between transition-all shadow-xs"
            >
              <div className="space-y-2.5">
                <div className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-700 border border-sky-100 flex items-center justify-center">
                  <UiGlyph name="bandage" size={22} />
                </div>
                <h3 className="text-sm font-bold text-navy-800 group-hover:text-sky-700 transition-colors">
                  Keluhan Kulit atau Luka Fisik?
                </h3>
                <p className="text-xs text-text-muted leading-relaxed">
                  Unggah foto kulit atau luka untuk mendapat ringkasan awal dan panduan langkah berikutnya.
                </p>
              </div>
              <div className="pt-4 flex items-center gap-1.5 text-xs font-bold text-sky-700">
                <span>Pindai Kulit &amp; Luka</span>
                <span className="group-hover:translate-x-1 transition-transform">
                  <ArrowRightIcon size={14} />
                </span>
              </div>
            </FrostedGlassCard>
          </Link>

          {/* 3. Screening Card */}
          <Link
            href="/app/skrining"
            className="group block rounded-3xl focus:outline-none focus:ring-2 focus:ring-sky-500 active:scale-[0.98] transition-transform"
          >
            <FrostedGlassCard
              radius={24}
              padding="p-5"
              className="bg-white/90 hover:bg-white border-slate-200/90 hover:border-sky-300 text-left h-full flex flex-col justify-between transition-all shadow-xs"
            >
              <div className="space-y-2.5">
                <div className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-700 border border-sky-100 flex items-center justify-center">
                  <UiGlyph name="health" size={22} />
                </div>
                <h3 className="text-sm font-bold text-navy-800 group-hover:text-sky-700 transition-colors">
                  Merasakan Gejala Tertentu?
                </h3>
                <p className="text-xs text-text-muted leading-relaxed">
                  Jawab pertanyaan bertahap sesuai gejala Anda untuk mendapat panduan awal yang lebih terarah.
                </p>
              </div>
              <div className="pt-4 flex items-center gap-1.5 text-xs font-bold text-sky-700">
                <span>Mulai Skrining Klinis</span>
                <span className="group-hover:translate-x-1 transition-transform">
                  <ArrowRightIcon size={14} />
                </span>
              </div>
            </FrostedGlassCard>
          </Link>
        </div>
      </section>

      {/* Akses Cepat Doctor Handshake (Desktop Card) */}
      <div className="md:col-span-2 xl:col-span-12">
        <FrostedGlassCard
          radius={24}
          padding="p-5 sm:p-6"
          className="bg-gradient-to-r from-sky-100/75 via-white/75 to-white/90 border-white/90 text-left"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-sky-800">
                <UiGlyph name="health" size={13} />
                <span>Akses saat pemeriksaan</span>
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-navy-800">
                Sedang bersama dokter?
              </h3>
              <p className="text-xs text-text-muted leading-relaxed">
                Tunjukkan PIN sesi agar dokter dapat melihat ringkasan kesehatan yang Anda pilih untuk dibagikan.
              </p>
            </div>

            <BinoMascot pose="doctor" className="hidden h-20 w-auto shrink-0 md:block" sizes="80px" />
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
              <Link
                href="/app/catatan"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-navy-800 px-4 text-xs font-bold text-white transition-colors duration-500 hover:bg-navy-700"
              >
                <UiGlyph name="lock" size={14} />
                <span>Buka PIN sesi</span>
              </Link>
              <Link
                href="/periksa"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white/85 px-4 text-xs font-bold text-navy-800 ring-1 ring-white transition-colors duration-500 hover:bg-white"
              >
                <span>Portal dokter</span>
                <NorthEastIcon size={13} />
              </Link>
            </div>
          </div>
        </FrostedGlassCard>
      </div>

      {/* 4.5. Status Skrining & Pencegahan Mandiri (Preventive Health Tracker) */}
      <section className="space-y-3 md:col-span-2 xl:col-span-12" aria-labelledby="screening-tracker-heading">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5 text-left">
            <div className="flex items-center gap-1.5">
              <UiGlyph name="health" size={17} className="text-sky-700" />
              <h2 id="screening-tracker-heading" className="text-sm font-extrabold text-navy-800 uppercase tracking-wider">
                Skrining &amp; Pencegahan Mandiri Kemenkes
              </h2>
            </div>
            <p className="text-xs text-text-muted">
              Pantau risiko kesehatan preventif berkala sesuai standar Kemenkes RI
            </p>
          </div>
          <Link
            href="/app/skrining"
            className="text-xs font-bold text-sky-700 hover:text-navy-800 hover:underline flex items-center gap-1"
          >
            <span>Semua 9 Modul</span>
            <ArrowRightIcon size={12} />
          </Link>
        </div>

        <details className="group rounded-[22px] bg-white/60 p-3 ring-1 ring-white/90">
          <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-3 px-2 text-xs font-bold text-navy-800">
            <span>Lihat topik pencegahan yang sering dipakai</span>
            <span aria-hidden className="text-lg font-light text-sky-700 transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-open:rotate-45">+</span>
          </summary>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Link
            href="/app/skrining?module=diabetes"
            className="group block rounded-2xl bg-white/85 p-3.5 border border-sky-100 hover:border-sky-300 transition-all shadow-xs"
          >
            <div className="flex items-center justify-between">
              <UiGlyph name="drop" size={19} className="text-sky-700" />
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700">
                Preventif
              </span>
            </div>
            <h4 className="mt-2 text-xs font-bold text-navy-800 group-hover:text-sky-700 transition-colors">
              Diabetes Melitus
            </h4>
            <p className="text-[11px] text-text-muted mt-0.5">
              Pola makan &amp; risiko glukosa
            </p>
          </Link>

          <Link
            href="/app/skrining?module=tension_headache"
            className="group block rounded-2xl bg-white/85 p-3.5 border border-sky-100 hover:border-sky-300 transition-all shadow-xs"
          >
            <div className="flex items-center justify-between">
              <UiGlyph name="heart" size={19} className="text-sky-700" />
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700">
                Kardiovaskular
              </span>
            </div>
            <h4 className="mt-2 text-xs font-bold text-navy-800 group-hover:text-sky-700 transition-colors">
              Hipertensi &amp; Nyeri
            </h4>
            <p className="text-[11px] text-text-muted mt-0.5">
              Tekanan &amp; ambang stres
            </p>
          </Link>

          <Link
            href="/app/skrining?module=tbc"
            className="group block rounded-2xl bg-white/85 p-3.5 border border-sky-100 hover:border-sky-300 transition-all shadow-xs"
          >
            <div className="flex items-center justify-between">
              <UiGlyph name="health" size={19} className="text-sky-700" />
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700">
                Respirasi
              </span>
            </div>
            <h4 className="mt-2 text-xs font-bold text-navy-800 group-hover:text-sky-700 transition-colors">
              TBC &amp; Paru
            </h4>
            <p className="text-[11px] text-text-muted mt-0.5">
              Evaluasi batuk berkala
            </p>
          </Link>

          <Link
            href="/app/skrining?module=skin_allergy"
            className="group block rounded-2xl bg-white/85 p-3.5 border border-amber-100 hover:border-amber-300 transition-all shadow-xs"
          >
            <div className="flex items-center justify-between">
              <UiGlyph name="leaf" size={19} className="text-sky-700" />
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">
                Imunologis
              </span>
            </div>
            <h4 className="mt-2 text-xs font-bold text-navy-800 group-hover:text-amber-700 transition-colors">
              Alergi &amp; Kulit
            </h4>
            <p className="text-[11px] text-text-muted mt-0.5">
              Reaksi alergen fisik
            </p>
          </Link>
        </div>
        </details>
      </section>

      {/* 5. Examination Section (Lab, Skin, Wound) */}
      <ExaminationCarousel showSwipeHint className="md:col-span-2 xl:col-span-12 mt-1" />

      {/* 6. Radar / Health Services Card */}
      <Link
        href="/app/radar"
        className="block group rounded-2xl md:col-span-2 xl:col-span-4 focus:outline-none focus:ring-2 focus:ring-sky-500 active:scale-[0.99] transition-transform"
        aria-label="Cari layanan kesehatan. Fasilitas dan obat di sekitar Anda."
      >
        <FrostedGlassCard
          radius={22}
          padding="p-3.5 sm:p-4"
          className="bg-[#EAF3F9]/90 border-slate-200/90 text-left hover:border-sky-300 transition-all"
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
      <HomeReminderCard summary={summary} className="md:col-span-2 xl:col-span-4" />

      {/* 8. Medical Records (SOAP) Card */}
      <Link
        href="/app/catatan"
        className="block group rounded-2xl md:col-span-2 xl:col-span-4 focus:outline-none focus:ring-2 focus:ring-sky-500 active:scale-[0.99] transition-transform"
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
      <div className="flex items-start gap-2 pt-2 text-left text-text-muted text-xs leading-relaxed md:col-span-2 xl:col-span-12">
        <span className="shrink-0 mt-0.5 text-text-muted">
          <InfoIcon size={16} />
        </span>
        <p>
          Informasi BantuSehat tidak menggantikan pemeriksaan tenaga medis. Jika keadaan darurat, hubungi 119.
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
