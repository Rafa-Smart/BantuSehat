import Link from 'next/link';
import { FrostedGlassCard } from '../components/frosted-glass-card';
import { ArrowRightIcon } from '../components/icons';
import { UiGlyph } from '../components/ui-glyph';
import { BinoMascot } from '../components/bino-mascot';

export function HomeEarlyDetectionHub() {
  return (
    <>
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
    </>
  );
}

export function HomeServiceGuide() {
  return (
    <>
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
    </>
  );
}
