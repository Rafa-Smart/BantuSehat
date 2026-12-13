'use client';

import Link from 'next/link';
import { FrostedGlassCard } from '../components/frosted-glass-card';
import { ArrowRightIcon, ChatIcon, EmergencySirenIcon, NorthEastIcon } from '../components/icons';
import { UiGlyph } from '../components/ui-glyph';
import { BinoMascot } from '../components/bino-mascot';

export function HomeHeader({ setShowConfig }: { setShowConfig: React.Dispatch<React.SetStateAction<boolean>> }) {
  return (
    <>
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
    </>
  );
}

export function HomeHeroCards() {
  return (
    <>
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
    </>
  );
}

export function HomeHandshakeCard() {
  return (
    <>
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
    </>
  );
}

export function HomePreventiveTracker() {
  return (
    <>
      {/* 4.5. Status Skrining & Pencegahan Mandiri (Preventive Health Tracker) */}
      <section className="space-y-3 md:col-span-2 xl:col-span-12" aria-labelledby="screening-tracker-heading">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5 text-left">
            <div className="flex items-center gap-1.5">
              <UiGlyph name="health" size={17} className="text-sky-700" />
              <h2 id="screening-tracker-heading" className="text-sm font-extrabold text-navy-800 uppercase tracking-wider">
                Skrining &amp; Pencegahan Mandiri
              </h2>
            </div>
            <p className="text-xs text-text-muted">
              Lihat sumber dan batas penggunaan pada setiap modul skrining.
            </p>
          </div>
          <Link
            href="/app/skrining"
            className="text-xs font-bold text-sky-700 hover:text-navy-800 hover:underline flex items-center gap-1"
          >
            <span>Semua 14 Modul</span>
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
    </>
  );
}
